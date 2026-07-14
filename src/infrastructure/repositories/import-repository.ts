import { randomUUID } from "node:crypto";

import type {
  FailedImportMetadata,
  ImportCommitCommand,
  ImportCommitPort,
  ImportCommitResult,
} from "../../application/services/import-confirmation-service";
import type { ImportPositionReader } from "../../application/services/import-preview-service";
import {
  computeImportDecisionDigest,
  type CurrentImportPosition,
  type ImportDecision,
} from "../../domain/imports/import-preview";
import { decimal, toDecimalString } from "../../domain/shared/decimal";
import type { DatabaseClient } from "../db/client";
import { AssetRepository, type AssetRecord } from "./asset-repository";
import { DatabaseRepository } from "./database-repository";
import { LedgerRepository } from "./ledger-repository";
import { WatchlistRepository } from "./watchlist-repository";

interface CurrentDecision {
  readonly rowNumber: number;
  readonly providerSymbol: string;
  readonly decision: Exclude<ImportDecision, "INVALID">;
  readonly asset: AssetRecord | null;
}

export interface ImportRepositoryOptions {
  readonly idGenerator?: () => string;
  readonly now?: () => Date;
}

function toMs(value: string, field: string): number {
  const milliseconds = Date.parse(value);
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    throw new TypeError(`${field} must be a valid non-negative UTC instant`);
  }
  return milliseconds;
}

function isOpenQuantity(value: string): boolean {
  return !decimal(value).isZero();
}

export class ImportRepository
  extends DatabaseRepository
  implements ImportCommitPort, ImportPositionReader
{
  private readonly assets: AssetRepository;
  private readonly ledger: LedgerRepository;
  private readonly watchlist: WatchlistRepository;
  private readonly nextId: () => string;
  private readonly now: () => Date;

  constructor(client: DatabaseClient, options: ImportRepositoryOptions = {}) {
    super(client);
    this.assets = new AssetRepository(client);
    this.ledger = new LedgerRepository(client, options.idGenerator);
    this.watchlist = new WatchlistRepository(client);
    this.nextId = options.idGenerator ?? randomUUID;
    this.now = options.now ?? (() => new Date());
  }

  async getCurrentPositions(
    providerSymbols: readonly string[],
  ): Promise<readonly CurrentImportPosition[]> {
    return this.currentPositions(providerSymbols);
  }

  async commitSuccessfulImport(command: ImportCommitCommand): Promise<ImportCommitResult> {
    return this.immediate(() => {
      const current = this.currentDecisions(command);
      const currentDigest = computeImportDecisionDigest(
        current.map((entry) => ({
          rowNumber: entry.rowNumber,
          providerSymbol: entry.providerSymbol,
          decision: entry.decision,
          assetId: entry.asset?.id ?? null,
        })),
      );
      if (currentDigest !== command.expectedDecisionSha256) {
        throw new Error("Import decisions changed after preview");
      }
      for (const entry of current) {
        const commandRow = command.rows.find((row) => row.rowNumber === entry.rowNumber);
        if (
          commandRow === undefined ||
          commandRow.decision !== entry.decision ||
          commandRow.assetId !== (entry.asset?.id ?? null)
        ) {
          throw new Error("Import commit rows do not match the revalidated decisions");
        }
      }

      const completedAt = this.now().toISOString();
      if (toMs(completedAt, "completedAt") < toMs(command.startedAt, "startedAt")) {
        throw new Error("Import completion cannot precede its start");
      }
      const batchId = this.nextId();
      const skippedCount = current.filter((entry) => entry.decision === "SKIP_EXISTING").length;
      const resetCount = current.filter((entry) => entry.decision === "RESET").length;
      const acceptedCount = current.length - skippedCount;
      const nativeBasis = new Map<string, ReturnType<typeof decimal>>();
      for (const row of command.rows) {
        if (row.decision === "SKIP_EXISTING") continue;
        const basis = decimal(row.shares).times(row.averageCost);
        nativeBasis.set(row.currency, (nativeBasis.get(row.currency) ?? decimal(0)).plus(basis));
      }
      const nativeCostBasisByCurrency = [...nativeBasis.entries()]
        .sort(([left], [right]) => left.localeCompare(right, "en"))
        .map(([currency, amount]) => ({ currency, amount: toDecimalString(amount) }));
      const nativeCostBasisJson = JSON.stringify(
        Object.fromEntries(
          nativeCostBasisByCurrency.map(({ currency, amount }) => [currency, amount]),
        ),
      );

      this.insertBatch({
        id: batchId,
        originalFilename: command.safeFileName,
        contentSha256: command.contentSha256,
        mode: command.mode,
        status: "SUCCEEDED",
        timezone: command.timezone,
        startedAt: command.startedAt,
        completedAt,
        sharedBlankDateEffectiveAt: command.sharedBlankDateEffectiveAt,
        totalRows: command.rows.length,
        acceptedRows: acceptedCount,
        skippedRows: skippedCount,
        resetRows: resetCount,
        errorRows: 0,
        snapshotCount: acceptedCount,
        watchlistMembershipCount: current.length,
        warningCount: 0,
        nativeCostBasisJson,
        safeErrorSummaryJson: null,
        createdAt: completedAt,
      });

      const createdAssetIds: string[] = [];
      const createdLedgerEventIds: string[] = [];
      const membershipIds = new Set<string>();
      for (const decision of current) {
        const row = command.rows.find((candidate) => candidate.rowNumber === decision.rowNumber)!;
        let asset = decision.asset;
        if (asset === null) {
          const assetId = this.nextId();
          asset = this.assets.upsertCanonical({
            id: assetId,
            displaySymbol: row.displaySymbol,
            providerSymbol: row.providerSymbol,
            name: null,
            assetType: row.assetType,
            exchangeCode: null,
            exchangeName: null,
            exchangeTimezone: null,
            nativeCurrency: row.currency,
            provider: "YAHOO",
            providerId: null,
            metadataSource: "INFERRED",
            enrichmentStatus: "PENDING",
            enrichmentErrorCode: null,
            createdAt: completedAt,
            updatedAt: completedAt,
          });
          createdAssetIds.push(asset.id);
        }

        const existingMembership = this.watchlist.findByAssetId(asset.id);
        const membership =
          existingMembership ??
          this.watchlist.ensureMembership({
            id: this.nextId(),
            assetId: asset.id,
            createdAt: completedAt,
          });
        membershipIds.add(membership.id);

        if (decision.decision === "SKIP_EXISTING") continue;
        const eventId = this.nextId();
        this.ledger.create({
          id: eventId,
          assetId: asset.id,
          eventType: "POSITION_SNAPSHOT",
          effectiveAt: row.effectiveAt,
          quantity: row.shares,
          unitPrice: row.averageCost,
          currency: row.currency,
          fees: "0",
          notesMarkdown: row.notesMarkdown === "" ? null : row.notesMarkdown,
          source: "CSV_IMPORT",
          importBatchId: batchId,
          createdAt: completedAt,
          updatedAt: completedAt,
          watchlistMembershipId: membership.id,
          watchlistCreatedAt: membership.createdAt,
        });
        createdLedgerEventIds.push(eventId);

        if (row.notesMarkdown.trim().length > 0) {
          const existingThesis = this.client.sqlite
            .prepare("SELECT id FROM position_theses WHERE asset_id = ?")
            .get(asset.id);
          if (existingThesis === undefined) {
            this.client.sqlite
              .prepare(
                `INSERT INTO position_theses (
                  id, asset_id, entry_rationale_md, fundamental_thesis_md, technical_setup_md,
                  risks_md, intended_holding_period, exit_conditions_md,
                  invalidation_conditions_md, review_at_ms, created_at_ms, updated_at_ms
                ) VALUES (?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL, ?, ?)`,
              )
              .run(
                this.nextId(),
                asset.id,
                row.notesMarkdown,
                toMs(completedAt, "completedAt"),
                toMs(completedAt, "completedAt"),
              );
          }
        }
      }

      if (membershipIds.size !== current.length) {
        throw new Error("Import rows did not resolve to unique watchlist memberships");
      }
      return {
        id: batchId,
        safeFileName: command.safeFileName,
        contentSha256: command.contentSha256,
        mode: command.mode,
        status: "SUCCEEDED",
        startedAt: command.startedAt,
        completedAt,
        sharedBlankDateEffectiveAt: command.sharedBlankDateEffectiveAt,
        dataRowCount: command.rows.length,
        acceptedCount,
        skippedCount,
        resetCount,
        snapshotCount: acceptedCount,
        buyCount: 0,
        sellCount: 0,
        watchlistMembershipCount: membershipIds.size,
        createdAssetIds,
        createdLedgerEventIds,
        nativeCostBasisByCurrency,
        issues: [],
      };
    });
  }

  async recordFailedImport(failure: FailedImportMetadata): Promise<void> {
    this.immediate(() => {
      this.insertBatch({
        id: this.nextId(),
        originalFilename: failure.safeFileName,
        contentSha256: failure.contentSha256,
        mode: failure.mode,
        status: "FAILED",
        timezone: failure.timezone,
        startedAt: failure.startedAt,
        completedAt: failure.completedAt,
        sharedBlankDateEffectiveAt: null,
        totalRows: failure.totalRows,
        acceptedRows: 0,
        skippedRows: 0,
        resetRows: 0,
        errorRows: failure.totalRows,
        snapshotCount: 0,
        watchlistMembershipCount: 0,
        warningCount: 0,
        nativeCostBasisJson: null,
        safeErrorSummaryJson: JSON.stringify({ code: failure.errorCode }),
        createdAt: failure.completedAt,
      });
    });
  }

  private currentPositions(providerSymbols: readonly string[]): readonly CurrentImportPosition[] {
    const wanted = new Set(providerSymbols.map((symbol) => symbol.trim().toUpperCase()));
    return this.assets
      .list()
      .filter((asset) => asset.provider === "YAHOO" && wanted.has(asset.providerSymbol))
      .map((asset) => ({
        assetId: asset.id,
        providerSymbol: asset.providerSymbol,
        quantity: this.ledger.projectForAsset(asset.id).quantity,
      }));
  }

  private currentDecisions(command: ImportCommitCommand): readonly CurrentDecision[] {
    const positions = new Map(
      this.currentPositions(command.rows.map((row) => row.providerSymbol)).map((position) => [
        position.providerSymbol,
        position,
      ]),
    );
    return command.rows.map((row) => {
      const position = positions.get(row.providerSymbol);
      const hasOpenPosition = position !== undefined && isOpenQuantity(position.quantity);
      const decision: Exclude<ImportDecision, "INVALID"> =
        command.mode === "RESET_MATCHING" && hasOpenPosition
          ? "RESET"
          : command.mode === "ADD_NEW_ONLY" && hasOpenPosition
            ? "SKIP_EXISTING"
            : "CREATE";
      return {
        rowNumber: row.rowNumber,
        providerSymbol: row.providerSymbol,
        decision,
        asset:
          position === undefined
            ? null
            : this.assets.findByCanonicalIdentity("YAHOO", position.providerSymbol),
      };
    });
  }

  private insertBatch(batch: {
    readonly id: string;
    readonly originalFilename: string | null;
    readonly contentSha256: string;
    readonly mode: "ADD_NEW_ONLY" | "RESET_MATCHING";
    readonly status: "SUCCEEDED" | "FAILED";
    readonly timezone: string;
    readonly startedAt: string;
    readonly completedAt: string;
    readonly sharedBlankDateEffectiveAt: string | null;
    readonly totalRows: number;
    readonly acceptedRows: number;
    readonly skippedRows: number;
    readonly resetRows: number;
    readonly errorRows: number;
    readonly snapshotCount: number;
    readonly watchlistMembershipCount: number;
    readonly warningCount: number;
    readonly nativeCostBasisJson: string | null;
    readonly safeErrorSummaryJson: string | null;
    readonly createdAt: string;
  }): void {
    this.client.sqlite
      .prepare(
        `INSERT INTO import_batches (
          id, original_filename, content_sha256, mode, status, timezone, started_at_ms,
          completed_at_ms, shared_blank_date_effective_at_ms, total_rows, accepted_rows,
          skipped_rows, reset_rows, error_rows, snapshot_count, buy_count, sell_count,
          watchlist_membership_count, warning_count, native_cost_basis_json,
          safe_error_summary_json, created_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)`,
      )
      .run(
        batch.id,
        batch.originalFilename,
        batch.contentSha256,
        batch.mode,
        batch.status,
        batch.timezone,
        toMs(batch.startedAt, "batch.startedAt"),
        toMs(batch.completedAt, "batch.completedAt"),
        batch.sharedBlankDateEffectiveAt === null
          ? null
          : toMs(batch.sharedBlankDateEffectiveAt, "batch.sharedBlankDateEffectiveAt"),
        batch.totalRows,
        batch.acceptedRows,
        batch.skippedRows,
        batch.resetRows,
        batch.errorRows,
        batch.snapshotCount,
        batch.watchlistMembershipCount,
        batch.warningCount,
        batch.nativeCostBasisJson,
        batch.safeErrorSummaryJson,
        toMs(batch.createdAt, "batch.createdAt"),
      );
  }
}
