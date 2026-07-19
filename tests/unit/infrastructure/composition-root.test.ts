import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

const ROOT_SYMBOL = Symbol.for("raz-trader.composition-root");
const ASSET_ID = "11111111-1111-4111-8111-111111111111";
const OUTSIDE_WATCHLIST_ASSET_ID = "22222222-2222-4222-8222-222222222222";

let databaseToClose: { close(): void } | null = null;
let temporaryDirectory: string | null = null;

async function createIsolatedRoot() {
  temporaryDirectory = mkdtempSync(join(tmpdir(), "raz-composition-root-"));
  vi.stubEnv("DATABASE_URL", `file:${join(temporaryDirectory, "test.sqlite")}`);
  vi.stubEnv("RAZ_MARKET_DATA_MODE", "offline");
  vi.resetModules();
  Reflect.deleteProperty(globalThis, ROOT_SYMBOL);

  const { getCompositionRoot } = await import("@/infrastructure/composition-root");
  const root = getCompositionRoot();
  databaseToClose = root.database;
  return root;
}

afterEach(() => {
  databaseToClose?.close();
  databaseToClose = null;
  if (temporaryDirectory !== null) {
    rmSync(temporaryDirectory, { force: true, recursive: true });
    temporaryDirectory = null;
  }
  Reflect.deleteProperty(globalThis, ROOT_SYMBOL);
  vi.resetModules();
});

describe.sequential("composition root registration", () => {
  it("re-registers every route-facing default when the durable root survives a module reload", async () => {
    const originalRoot = await createIsolatedRoot();

    vi.resetModules();
    const [
      watchlist,
      portfolio,
      ledger,
      preferences,
      planning,
      importPreview,
      importConfirmation,
      backup,
      aiContext,
      ibkrDiagnostics,
    ] = await Promise.all([
      import("@/application/services/watchlist-service"),
      import("@/application/services/portfolio-service"),
      import("@/application/services/ledger-service"),
      import("@/application/services/preferences-service"),
      import("@/application/services/planning-service"),
      import("@/application/services/import-preview-service"),
      import("@/application/services/import-confirmation-service"),
      import("@/application/services/backup-service"),
      import("@/application/services/ai-context-service"),
      import("@/application/services/ibkr-diagnostics-service"),
    ]);

    expect(() => watchlist.getDefaultWatchlistService()).toThrowError(
      expect.objectContaining({ code: "SERVICE_UNAVAILABLE" }),
    );

    const { getCompositionRoot } = await import("@/infrastructure/composition-root");
    const reloadedRoot = getCompositionRoot();

    expect(reloadedRoot).toBe(originalRoot);
    expect(watchlist.getDefaultWatchlistService()).toBe(reloadedRoot.watchlistService);
    expect(watchlist.getDefaultWatchlistRefreshService()).toBe(
      reloadedRoot.watchlistRefreshService,
    );
    expect(portfolio.getDefaultPortfolioService()).toBe(reloadedRoot.convertedPortfolioService);
    expect(ledger.getDefaultLedgerService()).toBe(reloadedRoot.ledgerService);
    expect(preferences.getDefaultPreferencesService()).toBe(reloadedRoot.preferencesService);
    expect(planning.getDefaultPlanningService()).toBe(reloadedRoot.planningService);
    expect(importPreview.getDefaultImportPreviewService()).toBe(reloadedRoot.importPreviewService);
    expect(importConfirmation.getDefaultImportConfirmationService()).toBe(
      reloadedRoot.importConfirmationService,
    );
    expect(backup.getDefaultBackupService()).toBe(reloadedRoot.backupService);
    expect(aiContext.getDefaultAiContextService()).toBe(reloadedRoot.aiContextService);
    expect(ibkrDiagnostics.getDefaultIbkrDiagnosticsService()).toBe(
      reloadedRoot.ibkrDiagnosticsService,
    );
  });

  it("refreshes only requested assets that belong to the local watchlist", async () => {
    const root = await createIsolatedRoot();
    root.assets.upsertCanonical({
      id: ASSET_ID,
      displaySymbol: "AAPL",
      providerSymbol: "AAPL",
      name: "Apple Inc.",
      assetType: "US_STOCK",
      exchangeCode: "NMS",
      exchangeName: "Nasdaq",
      exchangeTimezone: "America/New_York",
      nativeCurrency: "USD",
      provider: "YAHOO",
      providerId: null,
      metadataSource: "PROVIDER",
      enrichmentStatus: "RESOLVED",
      enrichmentErrorCode: null,
      createdAt: "2026-07-19T00:00:00.000Z",
      updatedAt: "2026-07-19T00:00:00.000Z",
    });
    root.watchlist.add(ASSET_ID);

    const enrich = vi.spyOn(root.marketWorkspace, "enrichAsset");
    const refresh = vi.spyOn(root.marketWorkspace, "refreshAssetSections").mockResolvedValue([]);

    await root.watchlistRefreshService.refresh([ASSET_ID, OUTSIDE_WATCHLIST_ASSET_ID]);

    expect(enrich).toHaveBeenCalledTimes(1);
    expect(enrich).toHaveBeenCalledWith(ASSET_ID);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith(ASSET_ID, ["QUOTE"]);
  });
});
