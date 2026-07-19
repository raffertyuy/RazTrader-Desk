import { randomBytes } from "node:crypto";
import { join } from "node:path";

import type { MarketDataProvider } from "@/application/ports/market-data-provider";
import {
  AiContextService,
  setDefaultAiContextService,
} from "@/application/services/ai-context-service";
import {
  BackupService,
  InMemoryRestorePreviewStore,
  setDefaultBackupService,
} from "@/application/services/backup-service";
import { AssetDetailService } from "@/application/services/asset-detail-service";
import { ConvertedPortfolioService } from "@/application/services/converted-portfolio-service";
import { FxService } from "@/application/services/fx-service";
import {
  IbkrDiagnosticsService,
  setDefaultIbkrDiagnosticsService,
} from "@/application/services/ibkr-diagnostics-service";
import {
  ImportConfirmationService,
  setDefaultImportConfirmationService,
} from "@/application/services/import-confirmation-service";
import {
  ImportPreviewService,
  setDefaultImportPreviewService,
} from "@/application/services/import-preview-service";
import { LedgerService, setDefaultLedgerService } from "@/application/services/ledger-service";
import {
  MarketDataService,
  type MarketDataExecutor,
} from "@/application/services/market-data-service";
import { MarketWorkspaceService } from "@/application/services/market-workspace-service";
import { RoutedMarketDataService } from "@/application/services/routed-market-data-service";
import {
  PlanningService,
  setDefaultPlanningService,
} from "@/application/services/planning-service";
import {
  PortfolioService,
  setDefaultPortfolioService,
} from "@/application/services/portfolio-service";
import {
  PreferencesService,
  setDefaultPreferencesService,
} from "@/application/services/preferences-service";
import {
  setDefaultWatchlistRefreshService,
  setDefaultWatchlistService,
  type WatchlistRefreshPort,
  WatchlistService,
} from "@/application/services/watchlist-service";
import { loadConfig, type RuntimeConfig } from "@/lib/config/env";
import { recordedFixtureDataset } from "@tests/fixtures/market-data/recorded-market-data";
import packageMetadata from "../../package.json";

import { SqliteAiContextReader } from "./ai/sqlite-ai-context-reader";
import { MarketCacheRepository } from "./cache/market-cache-repository";
import { getProcessDatabaseClient, type DatabaseClient } from "./db/client";
import { OnlineSafetyBackup } from "./db/online-backup";
import { FixtureMarketDataProvider } from "./market-data/fixtures/fixture-provider";
import { IbkrGatewayClient } from "./market-data/ibkr/ibkr-gateway-client";
import { IbkrMarketDataClient } from "./market-data/ibkr/ibkr-market-data-client";
import { IbkrMarketDataProvider } from "./market-data/ibkr/ibkr-provider";
import { IbkrRequestGovernor } from "./market-data/ibkr/ibkr-request-governor";
import { OfflineMarketDataProvider } from "./market-data/offline-provider";
import { SqliteQuoteReader } from "./market-data/sqlite-quote-reader";
import { YahooMarketDataProvider } from "./market-data/yahoo/yahoo-provider";
import { AssetRepository } from "./repositories/asset-repository";
import { BackupRepository } from "./repositories/backup-repository";
import { IdempotencyRepository } from "./repositories/idempotency-repository";
import { ImportRepository } from "./repositories/import-repository";
import { LedgerRepository } from "./repositories/ledger-repository";
import { PlanningRepository } from "./repositories/planning-repository";
import { ProviderBindingRepository } from "./repositories/provider-binding-repository";
import { PreferencesRepository } from "./repositories/preferences-repository";
import { WatchlistRepository } from "./repositories/watchlist-repository";

export interface CompositionRoot {
  readonly config: RuntimeConfig;
  readonly database: DatabaseClient;
  readonly provider: MarketDataProvider;
  readonly marketCache: MarketCacheRepository;
  readonly assets: AssetRepository;
  readonly watchlist: WatchlistRepository;
  readonly marketData: MarketDataExecutor;
  readonly assetDetail: AssetDetailService;
  readonly marketWorkspace: MarketWorkspaceService;
  readonly quoteReader: SqliteQuoteReader;
  readonly ledgerRepository: LedgerRepository;
  readonly preferencesRepository: PreferencesRepository;
  readonly planningRepository: PlanningRepository;
  readonly idempotency: IdempotencyRepository;
  readonly importRepository: ImportRepository;
  readonly backupRepository: BackupRepository;
  readonly watchlistService: WatchlistService;
  readonly watchlistRefreshService: WatchlistRefreshPort;
  readonly portfolioService: PortfolioService;
  readonly convertedPortfolioService: ConvertedPortfolioService;
  readonly fxService: FxService;
  readonly ledgerService: LedgerService;
  readonly preferencesService: PreferencesService;
  readonly planningService: PlanningService;
  readonly importPreviewService: ImportPreviewService;
  readonly importConfirmationService: ImportConfirmationService;
  readonly backupService: BackupService;
  readonly aiContextService: AiContextService;
  readonly ibkrDiagnosticsService: IbkrDiagnosticsService;
}

if (typeof window !== "undefined") {
  throw new Error("The application composition root is server-only.");
}

function selectProvider(
  config: RuntimeConfig,
  providers: {
    readonly yahoo: YahooMarketDataProvider;
    readonly ibkr: IbkrMarketDataProvider;
  },
): MarketDataProvider {
  switch (config.marketDataMode) {
    case "fixture":
      return new FixtureMarketDataProvider(recordedFixtureDataset, {
        testFixturesEnabled: config.fixtureData,
      });
    case "offline":
      return new OfflineMarketDataProvider();
    case "ibkr":
      return config.ibkr.enabled ? providers.ibkr : new OfflineMarketDataProvider("IBKR");
    case "hybrid":
      return config.ibkr.enabled ? providers.ibkr : providers.yahoo;
    case "yahoo":
      return providers.yahoo;
  }
}

function createCompositionRoot(): CompositionRoot {
  const config = loadConfig();
  const database = getProcessDatabaseClient({ databaseUrl: config.databaseUrl });
  const ibkrRequestGovernor = new IbkrRequestGovernor();
  const gatewayClient = new IbkrGatewayClient(config.ibkr, {
    governor: ibkrRequestGovernor,
  });
  const providerBindings = new ProviderBindingRepository(database);
  const yahooProvider = new YahooMarketDataProvider();
  const ibkrProvider = new IbkrMarketDataProvider({
    client: new IbkrMarketDataClient(config.ibkr, {
      governor: ibkrRequestGovernor,
    }),
    bindings: providerBindings,
  });
  const provider = selectProvider(config, {
    yahoo: yahooProvider,
    ibkr: ibkrProvider,
  });
  const marketCache = new MarketCacheRepository(database);
  const assets = new AssetRepository(database);
  const watchlist = new WatchlistRepository(database);
  const yahooMarketData = new MarketDataService({
    cache: marketCache,
    provider: yahooProvider,
  });
  const ibkrMarketData = new MarketDataService({
    cache: marketCache,
    provider: ibkrProvider,
  });
  let marketData: MarketDataExecutor;
  switch (config.marketDataMode) {
    case "yahoo":
      marketData = yahooMarketData;
      break;
    case "hybrid":
      marketData = config.ibkr.enabled
        ? new RoutedMarketDataService({
            ibkr: ibkrMarketData,
            yahoo: yahooMarketData,
          })
        : yahooMarketData;
      break;
    case "ibkr":
      marketData = config.ibkr.enabled
        ? ibkrMarketData
        : new MarketDataService({ cache: marketCache, provider });
      break;
    case "fixture":
    case "offline":
      marketData = new MarketDataService({ cache: marketCache, provider });
      break;
  }
  const assetDetail = new AssetDetailService(marketData);
  const marketWorkspace = new MarketWorkspaceService({
    assetDetail,
    assets,
    marketData,
  });
  const quoteReader = new SqliteQuoteReader(database, Date.now, config.marketDataMode);
  const ledgerRepository = new LedgerRepository(database);
  const preferencesRepository = new PreferencesRepository(database);
  preferencesRepository.initializeDefaultTimezone(config.defaultTimezone);
  const planningRepository = new PlanningRepository(database);
  const idempotency = new IdempotencyRepository(database);
  const importRepository = new ImportRepository(database);
  const backupRepository = new BackupRepository(database);
  const watchlistService = new WatchlistService({
    assets,
    quotes: quoteReader,
    repository: watchlist,
  });
  const portfolioService = new PortfolioService({
    assets,
    ledger: ledgerRepository,
    preferences: preferencesRepository,
    quotes: quoteReader,
  });
  const fxService = new FxService(marketData, provider.name);
  const convertedPortfolioService = new ConvertedPortfolioService(portfolioService, fxService);
  const ledgerService = new LedgerService({
    assets,
    idempotency,
    ledger: ledgerRepository,
    portfolio: portfolioService,
    watchlist,
  });
  const preferencesService = new PreferencesService({ repository: preferencesRepository });
  const planningService = new PlanningService({
    assets,
    idempotency,
    repository: planningRepository,
  });
  const tokenSecret = randomBytes(32);
  const importPreviewService = new ImportPreviewService({
    positionReader: importRepository,
    tokenSecret,
  });
  const importConfirmationService = new ImportConfirmationService({
    commitPort: importRepository,
    positionReader: importRepository,
    tokenSecret,
  });
  const backupService = new BackupService({
    appVersion: packageMetadata.version,
    previewStore: new InMemoryRestorePreviewStore(),
    repository: backupRepository,
    safetyBackup: new OnlineSafetyBackup(database, join(config.dataDirectory, "recovery")),
  });
  const aiContextService = new AiContextService({
    reader: new SqliteAiContextReader({
      assets,
      database,
      ledger: ledgerRepository,
      planning: planningRepository,
      quotes: quoteReader,
      watchlist,
    }),
  });
  const ibkrDiagnosticsService = new IbkrDiagnosticsService({
    client: gatewayClient,
    marketDataMode: config.marketDataMode,
  });
  const watchlistRefreshService: WatchlistRefreshPort = {
    async refresh(visibleAssetIds) {
      const membership = watchlist.list();
      const memberIds = new Set(membership.map((entry) => entry.assetId));
      const requested =
        visibleAssetIds === null
          ? membership.map((entry) => entry.assetId)
          : visibleAssetIds.filter((assetId) => memberIds.has(assetId));
      const outcomes = await Promise.all(
        requested.map(async (assetId) => {
          await marketWorkspace.enrichAsset(assetId);
          return marketWorkspace.refreshAssetSections(assetId, ["QUOTE"]);
        }),
      );
      return { outcomes: outcomes.flat() };
    },
  };
  return {
    config,
    database,
    provider,
    marketCache,
    assets,
    watchlist,
    marketData,
    assetDetail,
    marketWorkspace,
    quoteReader,
    ledgerRepository,
    preferencesRepository,
    planningRepository,
    idempotency,
    importRepository,
    backupRepository,
    watchlistService,
    watchlistRefreshService,
    portfolioService,
    convertedPortfolioService,
    fxService,
    ledgerService,
    preferencesService,
    planningService,
    importPreviewService,
    importConfirmationService,
    backupService,
    aiContextService,
    ibkrDiagnosticsService,
  };
}

function registerDefaultServices(root: CompositionRoot): void {
  setDefaultWatchlistService(root.watchlistService);
  setDefaultWatchlistRefreshService(root.watchlistRefreshService);
  setDefaultPortfolioService(root.convertedPortfolioService);
  setDefaultLedgerService(root.ledgerService);
  setDefaultPreferencesService(root.preferencesService);
  setDefaultPlanningService(root.planningService);
  setDefaultImportPreviewService(root.importPreviewService);
  setDefaultImportConfirmationService(root.importConfirmationService);
  setDefaultBackupService(root.backupService);
  setDefaultAiContextService(root.aiContextService);
  setDefaultIbkrDiagnosticsService(root.ibkrDiagnosticsService);
}

const rootSymbol = Symbol.for("raz-trader.composition-root");
const globalComposition = globalThis as typeof globalThis & {
  [rootSymbol]?: CompositionRoot;
};

export function getCompositionRoot(): CompositionRoot {
  globalComposition[rootSymbol] ??= createCompositionRoot();
  const root = globalComposition[rootSymbol];
  registerDefaultServices(root);
  return root;
}
