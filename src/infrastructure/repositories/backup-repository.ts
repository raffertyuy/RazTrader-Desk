import type {
  BackupPortableData,
  BackupRepository as BackupRepositoryPort,
  RestoreCounts,
} from "../../application/ports/backup";
import { projectLedger, type LedgerEvent } from "../../domain/accounting/ledger-projector";
import type { BackupDocument } from "../../domain/backup/backup-schema";
import type { DatabaseClient } from "../db/client";
import { DatabaseRepository } from "./database-repository";

function toMs(value: string, field: string): number {
  const milliseconds = Date.parse(value);
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    throw new TypeError(`${field} must be a valid non-negative UTC instant`);
  }
  return milliseconds;
}

function toInstant(value: number): string {
  return new Date(value).toISOString();
}

function parseJsonRecord(value: string | null): Record<string, string> | undefined {
  if (value === null) return undefined;
  const parsed = JSON.parse(value) as unknown;
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Stored import native cost summary is invalid");
  }
  return parsed as Record<string, string>;
}

function stringifyJson(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const serialized = JSON.stringify(value);
  if (serialized === undefined) throw new TypeError("Portable summary must be JSON serializable");
  return serialized;
}

export class BackupRepository extends DatabaseRepository implements BackupRepositoryPort {
  constructor(client: DatabaseClient) {
    super(client);
  }

  async hasUserData(): Promise<boolean> {
    const counts = this.client.sqlite
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM assets) +
          (SELECT COUNT(*) FROM watchlist_memberships) +
          (SELECT COUNT(*) FROM ledger_events) +
          (SELECT COUNT(*) FROM position_theses) +
          (SELECT COUNT(*) FROM personal_targets) +
          (SELECT COUNT(*) FROM import_batches) AS records,
          (SELECT COUNT(*) FROM user_preferences
             WHERE id = 1 AND (
               base_currency <> 'SGD' OR theme <> 'SYSTEM' OR timezone <> 'UTC' OR
               selected_refresh_seconds <> 60 OR watchlist_refresh_seconds <> 300 OR
               updated_at_ms <> 0
             )) AS changed_preferences`,
      )
      .get() as { records: number; changed_preferences: number };
    return counts.records > 0 || counts.changed_preferences > 0;
  }

  async exportPortableData(): Promise<BackupPortableData> {
    const read = this.client.sqlite.transaction((): BackupPortableData => {
      const assets = (
        this.client.sqlite
          .prepare(
            `SELECT id, display_symbol, provider_symbol, name, asset_type, exchange_code,
                    exchange_name, exchange_timezone, native_currency, provider, provider_id,
                    metadata_source, enrichment_status, created_at_ms, updated_at_ms
             FROM assets ORDER BY provider, provider_symbol, id`,
          )
          .all() as Array<Record<string, unknown>>
      ).map((row) => {
        if (row.provider !== "YAHOO") {
          throw new Error("Fixture-provider assets are not portable user data");
        }
        return {
          id: row.id as string,
          displaySymbol: row.display_symbol as string,
          providerSymbol: row.provider_symbol as string,
          name: row.name as string | null,
          assetType: row.asset_type as BackupPortableData["assets"][number]["assetType"],
          exchange: (row.exchange_code ?? row.exchange_name) as string | null,
          exchangeTimezone: row.exchange_timezone as string | null,
          nativeCurrency: row.native_currency as string,
          provider: "YAHOO" as const,
          providerId: row.provider_id as string | null,
          metadataSource:
            row.metadata_source as BackupPortableData["assets"][number]["metadataSource"],
          enrichmentStatus:
            row.enrichment_status as BackupPortableData["assets"][number]["enrichmentStatus"],
          createdAt: toInstant(row.created_at_ms as number),
          updatedAt: toInstant(row.updated_at_ms as number),
        };
      });

      const watchlist = (
        this.client.sqlite
          .prepare(
            `SELECT id, asset_id, sort_order, created_at_ms
             FROM watchlist_memberships ORDER BY sort_order, id`,
          )
          .all() as Array<Record<string, unknown>>
      ).map((row) => ({
        id: row.id as string,
        assetId: row.asset_id as string,
        sortOrder: row.sort_order as number,
        createdAt: toInstant(row.created_at_ms as number),
      }));

      const ledgerEvents = (
        this.client.sqlite
          .prepare(
            `SELECT id, asset_id, event_type, event_order, effective_at_ms, quantity_text,
                    unit_price_text, currency, fees_text, notes_markdown, source,
                    import_batch_id, created_at_ms, updated_at_ms
             FROM ledger_events ORDER BY asset_id, effective_at_ms, event_order`,
          )
          .all() as Array<Record<string, unknown>>
      ).map((row) => ({
        id: row.id as string,
        assetId: row.asset_id as string,
        eventType: row.event_type as BackupPortableData["ledgerEvents"][number]["eventType"],
        eventOrder: row.event_order as number,
        effectiveAt: toInstant(row.effective_at_ms as number),
        quantity: row.quantity_text as string,
        pricePerUnit: row.unit_price_text as string,
        currency: row.currency as string,
        fees: row.fees_text as string,
        notesMarkdown: row.notes_markdown as string | null,
        source: row.source as BackupPortableData["ledgerEvents"][number]["source"],
        importBatchId: row.import_batch_id as string | null,
        createdAt: toInstant(row.created_at_ms as number),
        updatedAt: toInstant(row.updated_at_ms as number),
      }));

      const theses = (
        this.client.sqlite
          .prepare(
            `SELECT id, asset_id, entry_rationale_md, fundamental_thesis_md, technical_setup_md,
                    risks_md, intended_holding_period, exit_conditions_md,
                    invalidation_conditions_md, review_at_ms, created_at_ms, updated_at_ms
             FROM position_theses ORDER BY asset_id, id`,
          )
          .all() as Array<Record<string, unknown>>
      ).map((row) => ({
        id: row.id as string,
        assetId: row.asset_id as string,
        entryRationale: row.entry_rationale_md as string | null,
        fundamentalThesis: row.fundamental_thesis_md as string | null,
        technicalSetup: row.technical_setup_md as string | null,
        risks: row.risks_md as string | null,
        intendedHoldingPeriod: row.intended_holding_period as string | null,
        exitConditions: row.exit_conditions_md as string | null,
        invalidationConditions: row.invalidation_conditions_md as string | null,
        reviewAt: row.review_at_ms === null ? null : toInstant(row.review_at_ms as number),
        createdAt: toInstant(row.created_at_ms as number),
        updatedAt: toInstant(row.updated_at_ms as number),
      }));

      const personalTargets = (
        this.client.sqlite
          .prepare(
            `SELECT id, asset_id, price_text, currency, target_at_ms, horizon, status,
                    notes_markdown, created_at_ms, updated_at_ms
             FROM personal_targets ORDER BY asset_id, created_at_ms, id`,
          )
          .all() as Array<Record<string, unknown>>
      ).map((row) => ({
        id: row.id as string,
        assetId: row.asset_id as string,
        value: row.price_text as string,
        currency: row.currency as string,
        targetAt: row.target_at_ms === null ? null : toInstant(row.target_at_ms as number),
        horizon: row.horizon as string | null,
        status: row.status as BackupPortableData["personalTargets"][number]["status"],
        notesMarkdown: row.notes_markdown as string | null,
        createdAt: toInstant(row.created_at_ms as number),
        updatedAt: toInstant(row.updated_at_ms as number),
      }));

      const preferenceRow = this.client.sqlite
        .prepare(
          `SELECT base_currency, theme, timezone, selected_refresh_seconds,
                  watchlist_refresh_seconds, updated_at_ms
           FROM user_preferences WHERE id = 1`,
        )
        .get() as Record<string, unknown> | undefined;
      if (preferenceRow === undefined) throw new Error("The singleton preferences row is missing");
      const preferences = {
        baseCurrency: preferenceRow.base_currency as string,
        theme: preferenceRow.theme as BackupPortableData["preferences"]["theme"],
        timezone: preferenceRow.timezone as string,
        selectedRefreshSeconds: preferenceRow.selected_refresh_seconds as number,
        watchlistRefreshSeconds: preferenceRow.watchlist_refresh_seconds as number,
        updatedAt: toInstant(preferenceRow.updated_at_ms as number),
      };

      const importBatches = (
        this.client.sqlite
          .prepare(
            `SELECT id, original_filename, content_sha256, mode, status, timezone,
                    started_at_ms, completed_at_ms, shared_blank_date_effective_at_ms,
                    total_rows, accepted_rows, skipped_rows, reset_rows, error_rows,
                    snapshot_count, buy_count, sell_count, watchlist_membership_count,
                    warning_count, native_cost_basis_json, created_at_ms
             FROM import_batches ORDER BY created_at_ms, id`,
          )
          .all() as Array<Record<string, unknown>>
      ).map((row) => {
        const warnings = row.warning_count as number;
        const nativeCostBasis = parseJsonRecord(row.native_cost_basis_json as string | null);
        return {
          id: row.id as string,
          originalFilename: row.original_filename as string | null,
          contentSha256: row.content_sha256 as string,
          mode: row.mode as BackupPortableData["importBatches"][number]["mode"],
          status: row.status as BackupPortableData["importBatches"][number]["status"],
          timezone: row.timezone as string,
          startedAt: toInstant(row.started_at_ms as number),
          completedAt: toInstant(row.completed_at_ms as number),
          sharedBlankDateEffectiveAt:
            row.shared_blank_date_effective_at_ms === null
              ? null
              : toInstant(row.shared_blank_date_effective_at_ms as number),
          totalRows: row.total_rows as number,
          acceptedRows: row.accepted_rows as number,
          skippedRows: row.skipped_rows as number,
          resetRows: row.reset_rows as number,
          errorRows: row.error_rows as number,
          snapshotCount: row.snapshot_count as number,
          buyCount: 0 as const,
          sellCount: 0 as const,
          watchlistMembershipCount: row.watchlist_membership_count as number,
          createdAt: toInstant(row.created_at_ms as number),
          summary:
            warnings === 0 && nativeCostBasis === undefined ? null : { warnings, nativeCostBasis },
        };
      });

      return {
        assets,
        watchlist,
        ledgerEvents,
        theses,
        personalTargets,
        preferences,
        importBatches,
      };
    });
    return read.deferred();
  }

  async replacePortableData(document: BackupDocument): Promise<RestoreCounts> {
    return this.immediate(() => {
      this.clearCurrentData();
      this.insertPortableData(document);
      this.assertRestoredInvariants(document);
      return {
        assets: document.assets.length,
        watchlistItems: document.watchlist.length,
        ledgerEvents: document.ledgerEvents.length,
        theses: document.theses.length,
        personalTargets: document.personalTargets.length,
        importBatches: document.importBatches.length,
      };
    });
  }

  private clearCurrentData(): void {
    for (const table of [
      "market_cache_entries",
      "idempotency_records",
      "personal_targets",
      "position_theses",
      "ledger_events",
      "watchlist_memberships",
      "import_batches",
      "assets",
      "user_preferences",
    ]) {
      this.client.sqlite.exec(`DELETE FROM ${table}`);
    }
  }

  private insertPortableData(document: BackupDocument): void {
    const insertAsset = this.client.sqlite.prepare(
      `INSERT INTO assets (
        id, display_symbol, provider_symbol, name, asset_type, exchange_code,
        exchange_name, exchange_timezone, native_currency, provider, provider_id,
        metadata_source, enrichment_status, enrichment_error_code, created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
    );
    for (const asset of document.assets) {
      insertAsset.run(
        asset.id,
        asset.displaySymbol,
        asset.providerSymbol,
        asset.name ?? null,
        asset.assetType,
        asset.exchange ?? null,
        asset.exchangeTimezone ?? null,
        asset.nativeCurrency,
        asset.provider,
        asset.providerId ?? null,
        asset.metadataSource,
        asset.enrichmentStatus,
        toMs(asset.createdAt, "asset.createdAt"),
        toMs(asset.updatedAt, "asset.updatedAt"),
      );
    }

    const insertBatch = this.client.sqlite.prepare(
      `INSERT INTO import_batches (
        id, original_filename, content_sha256, mode, status, timezone, started_at_ms,
        completed_at_ms, shared_blank_date_effective_at_ms, total_rows, accepted_rows,
        skipped_rows, reset_rows, error_rows, snapshot_count, buy_count, sell_count,
        watchlist_membership_count, warning_count, native_cost_basis_json,
        safe_error_summary_json, created_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
    );
    for (const batch of document.importBatches) {
      insertBatch.run(
        batch.id,
        batch.originalFilename ?? null,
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
        batch.buyCount,
        batch.sellCount,
        batch.watchlistMembershipCount,
        batch.summary?.warnings ?? 0,
        stringifyJson(batch.summary?.nativeCostBasis),
        toMs(batch.createdAt, "batch.createdAt"),
      );
    }

    const insertMembership = this.client.sqlite.prepare(
      "INSERT INTO watchlist_memberships (id, asset_id, sort_order, created_at_ms) VALUES (?, ?, ?, ?)",
    );
    for (const membership of document.watchlist) {
      insertMembership.run(
        membership.id,
        membership.assetId,
        membership.sortOrder,
        toMs(membership.createdAt, "membership.createdAt"),
      );
    }

    const insertEvent = this.client.sqlite.prepare(
      `INSERT INTO ledger_events (
        id, asset_id, event_type, event_order, effective_at_ms, quantity_text,
        unit_price_text, currency, fees_text, notes_markdown, source, import_batch_id,
        created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const event of document.ledgerEvents) {
      insertEvent.run(
        event.id,
        event.assetId,
        event.eventType,
        event.eventOrder,
        toMs(event.effectiveAt, "event.effectiveAt"),
        event.quantity,
        event.pricePerUnit,
        event.currency,
        event.fees,
        event.notesMarkdown ?? null,
        event.source,
        event.importBatchId ?? null,
        toMs(event.createdAt, "event.createdAt"),
        toMs(event.updatedAt, "event.updatedAt"),
      );
    }

    const insertThesis = this.client.sqlite.prepare(
      `INSERT INTO position_theses (
        id, asset_id, entry_rationale_md, fundamental_thesis_md, technical_setup_md,
        risks_md, intended_holding_period, exit_conditions_md, invalidation_conditions_md,
        review_at_ms, created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const thesis of document.theses) {
      insertThesis.run(
        thesis.id,
        thesis.assetId,
        thesis.entryRationale ?? null,
        thesis.fundamentalThesis ?? null,
        thesis.technicalSetup ?? null,
        thesis.risks ?? null,
        thesis.intendedHoldingPeriod ?? null,
        thesis.exitConditions ?? null,
        thesis.invalidationConditions ?? null,
        thesis.reviewAt == null ? null : toMs(thesis.reviewAt, "thesis.reviewAt"),
        toMs(thesis.createdAt, "thesis.createdAt"),
        toMs(thesis.updatedAt, "thesis.updatedAt"),
      );
    }

    const insertTarget = this.client.sqlite.prepare(
      `INSERT INTO personal_targets (
        id, asset_id, price_text, currency, target_at_ms, horizon, status,
        notes_markdown, created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const target of document.personalTargets) {
      insertTarget.run(
        target.id,
        target.assetId,
        target.value,
        target.currency,
        target.targetAt == null ? null : toMs(target.targetAt, "target.targetAt"),
        target.horizon ?? null,
        target.status,
        target.notesMarkdown ?? null,
        toMs(target.createdAt, "target.createdAt"),
        toMs(target.updatedAt, "target.updatedAt"),
      );
    }

    this.client.sqlite
      .prepare(
        `INSERT INTO user_preferences (
          id, base_currency, theme, timezone, selected_refresh_seconds,
          watchlist_refresh_seconds, updated_at_ms
        ) VALUES (1, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        document.preferences.baseCurrency,
        document.preferences.theme,
        document.preferences.timezone,
        document.preferences.selectedRefreshSeconds,
        document.preferences.watchlistRefreshSeconds,
        toMs(document.preferences.updatedAt, "preferences.updatedAt"),
      );
  }

  private assertRestoredInvariants(document: BackupDocument): void {
    const currencyMismatch = this.client.sqlite
      .prepare(
        `SELECT e.id FROM ledger_events e
         JOIN assets a ON a.id = e.asset_id
         WHERE e.currency <> a.native_currency LIMIT 1`,
      )
      .get();
    if (currencyMismatch !== undefined) {
      throw new Error("Restored ledger event currency does not match its asset");
    }
    const missingImport = this.client.sqlite
      .prepare(
        "SELECT id FROM ledger_events WHERE source = 'CSV_IMPORT' AND import_batch_id IS NULL LIMIT 1",
      )
      .get();
    if (missingImport !== undefined) throw new Error("Restored CSV event lacks import provenance");

    const membershipOrders = this.client.sqlite
      .prepare("SELECT sort_order FROM watchlist_memberships ORDER BY sort_order")
      .all() as Array<{ sort_order: number }>;
    membershipOrders.forEach((row, index) => {
      if (row.sort_order !== index) throw new Error("Restored watchlist order is not contiguous");
    });

    const ledgerRows = this.client.sqlite
      .prepare(
        `SELECT id, asset_id, event_type, event_order, effective_at_ms, quantity_text,
                unit_price_text, currency, fees_text, notes_markdown, source, import_batch_id
         FROM ledger_events ORDER BY asset_id, effective_at_ms, event_order`,
      )
      .all() as Array<Record<string, unknown>>;
    const byAsset = new Map<string, LedgerEvent[]>();
    for (const row of ledgerRows) {
      const assetId = row.asset_id as string;
      const events = byAsset.get(assetId) ?? [];
      events.push({
        id: row.id as string,
        assetId,
        eventType: row.event_type as LedgerEvent["eventType"],
        eventOrder: row.event_order as number,
        effectiveAt: toInstant(row.effective_at_ms as number),
        quantity: row.quantity_text as string,
        unitPrice: row.unit_price_text as string,
        currency: row.currency as string,
        fees: row.fees_text as string,
        notesMarkdown: row.notes_markdown as string | null,
        source: row.source as LedgerEvent["source"],
        importBatchId: row.import_batch_id as string | null,
      });
      byAsset.set(assetId, events);
    }
    for (const events of byAsset.values()) projectLedger(events);

    const foreignKeyFailures = this.client.sqlite.prepare("PRAGMA foreign_key_check").all();
    if (foreignKeyFailures.length > 0) throw new Error("Restored data failed foreign-key checks");

    const expected: Record<string, number> = {
      assets: document.assets.length,
      watchlist_memberships: document.watchlist.length,
      ledger_events: document.ledgerEvents.length,
      position_theses: document.theses.length,
      personal_targets: document.personalTargets.length,
      import_batches: document.importBatches.length,
    };
    for (const [table, count] of Object.entries(expected)) {
      const stored = this.client.sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as {
        count: number;
      };
      if (stored.count !== count) throw new Error(`Restored ${table} count does not match input`);
    }
  }
}
