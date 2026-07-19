import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DirtyNavigationHistoryAdapter } from "@/components/workspace/dirty-navigation-provider";
import type { AsyncRegionState } from "@/components/ui/async-region";
import type {
  AnalystTargetDto,
  AssetDetailDto,
  AssetDto,
  AssetSearchDto,
  AssetSearchResultDto,
  CacheMetadataDto,
  ChartDto,
  NewsDto,
  WatchlistItemDto,
} from "@/lib/client/contracts/market-data";
import type {
  BaseCurrencyAggregateDto,
  CurrentPositionDto,
  PortfolioSnapshotDto,
  PositionDetailDto,
} from "@/lib/client/contracts/portfolio";
import type { PreferencesDto } from "@/lib/client/contracts/preferences";

const mocks = vi.hoisted(() => ({
  getApi: vi.fn(),
  mutateCache: vi.fn(),
  mutateApi: vi.fn(),
  navigate: vi.fn(),
  pathname: "/watchlist",
  reloadLatest: vi.fn(),
  replace: vi.fn(),
  save: vi.fn(),
  setTheme: vi.fn(),
  timezone: "UTC" as string,
  usePortfolio: vi.fn(),
  useSWR: vi.fn(),
  useAssetResearch: vi.fn(),
  useLedger: vi.fn(),
  usePosition: vi.fn(),
  usePositionPlan: vi.fn(),
  useWatchlist: vi.fn(),
}));

const initialPreferences: PreferencesDto = {
  baseCurrency: "SGD",
  theme: "SYSTEM",
  timezone: "UTC",
  selectedRefreshSeconds: 60,
  watchlistRefreshSeconds: 300,
  updatedAt: "2026-07-14T00:00:00.000Z",
  version: 1,
};

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: mocks.navigate, replace: mocks.replace }),
}));
vi.mock("swr", () => ({
  default: mocks.useSWR,
  useSWRConfig: () => ({ mutate: mocks.mutateCache }),
}));
vi.mock("@/lib/client/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/client/api")>();
  return { ...actual, getApi: mocks.getApi, mutateApi: mocks.mutateApi };
});
vi.mock("@/features/preferences/theme-provider", () => ({
  useTheme: () => ({ preference: "system", resolved: "light", setPreference: mocks.setTheme }),
}));
vi.mock("@/features/preferences/use-preferences", () => ({
  preferenceFailure: (caught: unknown) => ({
    conflict: false,
    message: caught instanceof Error ? caught.message : "Settings could not be saved.",
  }),
  usePreferences: () => ({
    response: {
      data: initialPreferences,
      etag: '"preferences-1"',
      meta: { requestId: "test", generatedAt: initialPreferences.updatedAt },
    },
    data: initialPreferences,
    isLoading: false,
    error: undefined,
    save: mocks.save,
    reloadLatest: mocks.reloadLatest,
  }),
}));
vi.mock("@/features/market-data/presentation-context", () => ({
  providerStatusFromCaches: () => "UNKNOWN",
  providerStatusFromRegionKinds: () => "UNKNOWN",
  useMarketDataPresentation: () => ({ timezone: mocks.timezone, providerStatus: "CURRENT" }),
  useProviderStatusReport: () => undefined,
}));
vi.mock("@/features/watchlist/use-watchlist", () => ({ useWatchlist: mocks.useWatchlist }));
vi.mock("@/features/portfolio/use-portfolio", () => ({ usePortfolio: mocks.usePortfolio }));
vi.mock("@/features/research/use-asset-research", () => ({
  useAssetResearch: mocks.useAssetResearch,
}));
vi.mock("@/features/portfolio/use-position", () => ({ usePosition: mocks.usePosition }));
vi.mock("@/features/ledger/use-ledger", () => ({ useLedger: mocks.useLedger }));
vi.mock("@/features/planning/use-position-plan", () => ({
  usePositionPlan: mocks.usePositionPlan,
}));

import { useImportWorkflow } from "@/features/import/use-import-workflow";
import { DirtyNavigationProvider } from "@/components/workspace/dirty-navigation-provider";
import { WorkspaceResourceBoundary } from "@/components/workspace/workspace-resource-boundary";
import { WorkspaceNoticeProvider } from "@/components/workspace/workspace-notice";
import { MarketWorkspaceFrame } from "@/features/market-workspace/market-workspace-frame";
import { PositionRail } from "@/features/portfolio/position-rail";
import { PositionWorkspace } from "@/features/portfolio/position-workspace";
import { ThesisPanel } from "@/features/planning/thesis-panel";
import type { PositionPlanController } from "@/features/planning/use-position-plan";
import { SettingsDrawer } from "@/features/preferences/settings-drawer";
import { AssetResearchWorkspace } from "@/features/research/asset-research-workspace";
import { GlobalAssetSearch } from "@/features/watchlist/global-asset-search";
import { WatchlistWorkspace } from "@/features/watchlist/watchlist-workspace";

const ASSET_A = "11111111-1111-4111-8111-111111111111";
const ASSET_B = "22222222-2222-4222-8222-222222222222";
const ASSET_C = "33333333-3333-4333-8333-333333333333";
const GENERATED_AT = "2026-07-14T08:30:05.000Z";

function cache(
  state: CacheMetadataDto["state"] = "FRESH",
  overrides: Partial<CacheMetadataDto> = {},
): CacheMetadataDto {
  return {
    provider: "YAHOO",
    sourceLabel: "Yahoo Finance cache",
    sourceTimestamp: "2026-07-14T08:30:00.000Z",
    retrievedAt: GENERATED_AT,
    lastSuccessfulAt: GENERATED_AT,
    freshUntil: "2026-07-14T08:35:05.000Z",
    staleSince: state === "STALE" ? "2026-07-14T08:35:05.000Z" : null,
    state,
    session: "REGULAR",
    ageSeconds: 5,
    revalidating: false,
    lastError: null,
    ...overrides,
  };
}

function asset(id: string, symbol: string, name = `${symbol} Incorporated`): AssetDto {
  return {
    id,
    provider: "YAHOO",
    providerSymbol: symbol,
    displaySymbol: symbol,
    name,
    assetType: "US_STOCK",
    exchangeCode: "NMS",
    exchangeName: "Nasdaq Global Select Market",
    exchangeTimezone: "America/New_York",
    nativeCurrency: "USD",
    enrichmentStatus: "RESOLVED",
    createdAt: GENERATED_AT,
    updatedAt: GENERATED_AT,
    version: 1,
  };
}

function watchlistItem(
  id: string,
  symbol: string,
  order: number,
  options: Readonly<{
    cacheState?: CacheMetadataDto["state"];
    name?: string;
    price?: string | null;
    change?: string | null;
    percent?: string | null;
  }> = {},
): WatchlistItemDto {
  return {
    membershipId: `membership-${order}`,
    asset: asset(id, symbol, options.name),
    order,
    addedAt: GENERATED_AT,
    quote: {
      data: {
        currency: "USD",
        regularMarketPrice: options.price === undefined ? "314.9800" : options.price,
        regularMarketPreviousClose: "317.3100",
        regularMarketOpen: "313.7600",
        regularMarketDayLow: "311.9100",
        regularMarketDayHigh: "315.6900",
        regularMarketVolume: "6210000",
        regularMarketChange: options.change === undefined ? "-2.3300" : options.change,
        regularMarketChangePercent: options.percent === undefined ? "-0.7300" : options.percent,
        regularMarketTime: "2026-07-14T08:30:00.000Z",
        extended: null,
      },
      cache: cache(options.cacheState),
    },
  };
}

function position(
  id: string,
  symbol: string,
  options: Readonly<{
    cacheState?: CacheMetadataDto["state"];
    marketValue?: string | null;
    unrealized?: string | null;
    unrealizedPercent?: string | null;
  }> = {},
): CurrentPositionDto {
  const currentAsset = asset(id, symbol);
  return {
    asset: currentAsset,
    quantity: "100.00000000",
    averageUnitCost: "250.0000",
    costBasis: "25000.0000",
    realizedResult: "0.0000",
    currentPrice: "314.9800",
    marketValue: options.marketValue === undefined ? "31498.0000" : options.marketValue,
    unrealizedResult: options.unrealized === undefined ? "6498.0000" : options.unrealized,
    unrealizedResultPercent:
      options.unrealizedPercent === undefined ? "25.9920" : options.unrealizedPercent,
    dailyMovement: "-233.0000",
    currency: "USD",
    quote: watchlistItem(id, symbol, 0, { cacheState: options.cacheState }).quote,
    ledgerVersion: 1,
  };
}

function aggregate(
  complete = true,
  overrides: Partial<BaseCurrencyAggregateDto> = {},
): BaseCurrencyAggregateDto {
  return {
    baseCurrency: "SGD",
    marketValue: complete ? "111864.3700" : null,
    costBasis: complete ? "90000.0000" : null,
    unrealizedResult: complete ? "21864.3700" : null,
    realizedResult: complete ? "400.0000" : null,
    dailyMovement: complete ? "0.0000" : null,
    complete,
    missingCurrencies: complete ? [] : ["JPY"],
    conversions: [],
    ...overrides,
  };
}

function portfolioSnapshot(
  positions: readonly CurrentPositionDto[],
  baseAggregate: BaseCurrencyAggregateDto = aggregate(),
): PortfolioSnapshotDto {
  return {
    positions,
    nativeSubtotals: [],
    baseAggregate,
    version: 1,
    calculatedAt: GENERATED_AT,
  };
}

function detail(id: string, symbol: string): AssetDetailDto {
  const currentAsset = asset(id, symbol);
  const evidence = cache();
  return {
    asset: currentAsset,
    quote: watchlistItem(id, symbol, 0).quote,
    fundamentals: { data: null, cache: evidence },
    analystTarget: { data: null, cache: evidence },
    earnings: { events: [], cache: evidence },
    dividends: {
      events: [],
      annualTotals: [],
      recordedYearCount: 0,
      consecutivePaymentYears: 0,
      cache: evidence,
    },
  };
}

function chart(id: string): ChartDto {
  return {
    assetId: id,
    currency: "USD",
    exchangeTimezone: "America/New_York",
    range: "ONE_YEAR",
    interval: "1d",
    priceBasis: "RAW",
    bars: [],
    dividends: [],
    splits: [],
    cache: cache(),
  };
}

function news(id: string): NewsDto {
  return { assetId: id, items: [], cache: cache() };
}

function loadedWatchlist(items: readonly WatchlistItemDto[]) {
  return {
    data: { items, version: 1, updatedAt: GENERATED_AT },
    error: undefined,
    isLoading: false,
    isValidating: false,
    mutate: vi.fn().mockResolvedValue(undefined),
    add: vi.fn().mockResolvedValue(undefined),
    refresh: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    reorder: vi.fn().mockResolvedValue(undefined),
  };
}

function loadedPortfolio(positions: readonly CurrentPositionDto[], baseAggregate = aggregate()) {
  return {
    data: portfolioSnapshot(positions, baseAggregate),
    error: undefined,
    isLoading: false,
    isValidating: false,
    mutate: vi.fn().mockResolvedValue(undefined),
  };
}

function marketFrame(children: ReactNode) {
  return (
    <WorkspaceNoticeProvider>
      <MarketWorkspaceFrame>{children}</MarketWorkspaceFrame>
    </WorkspaceNoticeProvider>
  );
}

function envelope<Data>(data: Data) {
  return {
    data,
    etag: '"test-1"',
    meta: { requestId: "component-test", generatedAt: GENERATED_AT },
  };
}

function deferred<Data>() {
  let resolve!: (value: Data | PromiseLike<Data>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<Data>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function researchController(currentAsset?: AssetDto) {
  const initialRegion = { kind: "initialLoading" as const };
  return {
    asset: currentAsset,
    quote: initialRegion,
    chart: initialRegion,
    fundamentals: initialRegion,
    analystTarget: initialRegion,
    earnings: initialRegion,
    dividends: initialRegion,
    news: initialRegion,
    range: "ONE_YEAR" as const,
    interval: "1d" as const,
    active: new Set(["volume", "sma20"]),
    isRefreshing: false,
    refreshingSections: new Set(),
    setRange: vi.fn(),
    setInterval: vi.fn(),
    toggleIndicator: vi.fn(),
    refresh: vi.fn().mockResolvedValue(undefined),
    retrySection: vi.fn().mockResolvedValue(undefined),
  };
}

function historyAdapter(href: string): DirtyNavigationHistoryAdapter {
  let entry = { href, state: null as unknown };
  const listeners = new Set<(next: typeof entry) => void>();
  return {
    current: () => entry,
    push: (next) => {
      entry = next;
    },
    replace: (next) => {
      entry = next;
    },
    go: vi.fn(),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

describe("preference consumers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, "", "/");
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    mocks.pathname = "/watchlist";
    mocks.timezone = "UTC";
    mocks.save.mockResolvedValue(initialPreferences);
    mocks.getApi.mockRejectedValue(new Error("No API response was arranged for this test."));
    mocks.mutateApi.mockResolvedValue(null);
    mocks.useSWR.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isValidating: false,
      mutate: vi.fn().mockResolvedValue(undefined),
    });
    mocks.useWatchlist.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isValidating: false,
      mutate: vi.fn(),
      add: vi.fn(),
      refresh: vi.fn(),
      remove: vi.fn(),
      reorder: vi.fn(),
    });
    mocks.usePortfolio.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isValidating: false,
      mutate: vi.fn(),
    });
    mocks.useAssetResearch.mockReturnValue(researchController());
    mocks.usePosition.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      mutate: vi.fn(),
      invalidateProjections: vi.fn(),
    });
    mocks.useLedger.mockReturnValue({});
    mocks.usePositionPlan.mockReturnValue({});
  });

  it("passes persisted intervals to every mounted refresh scheduler", () => {
    const watchlist = render(marketFrame(<WatchlistWorkspace />));
    expect(mocks.useWatchlist).toHaveBeenLastCalledWith(300);
    expect(mocks.usePortfolio).toHaveBeenLastCalledWith();
    watchlist.unmount();

    mocks.pathname = `/watchlist/${ASSET_A}`;
    const research = render(marketFrame(<AssetResearchWorkspace assetId={ASSET_A} />));
    expect(mocks.useAssetResearch).toHaveBeenLastCalledWith(ASSET_A, 60);
    research.unmount();

    const position = render(<PositionWorkspace assetId={ASSET_B} />);
    expect(mocks.usePosition).toHaveBeenLastCalledWith(ASSET_B, 60);
    expect(mocks.useAssetResearch).toHaveBeenLastCalledWith(ASSET_B, 60);
    position.unmount();
  });

  it("invalidates the open Portfolio only after a changed base currency is saved", async () => {
    const user = userEvent.setup();
    mocks.save.mockResolvedValue({ ...initialPreferences, baseCurrency: "USD", version: 2 });

    render(<SettingsDrawer open onOpenChange={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Base currency"), "USD");
    await user.click(screen.getByRole("button", { name: "Save settings" }));

    expect(mocks.save).toHaveBeenCalledWith(
      expect.objectContaining({ baseCurrency: "USD", selectedRefreshSeconds: 60 }),
    );
    expect(mocks.mutateCache).toHaveBeenCalledTimes(1);
    expect(mocks.mutateCache).toHaveBeenCalledWith("/api/v1/portfolio");
    expect(screen.getByText("Settings saved and active workspaces updated.")).toBeVisible();
  });

  it("does not apply a failed settings draft to Portfolio consumers", async () => {
    const user = userEvent.setup();
    mocks.save.mockRejectedValue(new Error("The settings update was rejected."));

    render(<SettingsDrawer open onOpenChange={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Base currency"), "USD");
    await user.click(screen.getByRole("button", { name: "Save settings" }));

    expect(mocks.mutateCache).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("The settings update was rejected.");
  });

  it("clears a draft timezone override on reset and re-adopts later saved values", () => {
    const { result, rerender } = renderHook(() => useImportWorkflow());

    act(() => result.current.setTimezone("Asia/Tokyo"));
    expect(result.current.source.timezone).toBe("Asia/Tokyo");

    mocks.timezone = "America/New_York";
    rerender();
    expect(result.current.source.timezone).toBe("Asia/Tokyo");

    act(() => result.current.reset());
    expect(result.current.source.timezone).toBe("America/New_York");

    mocks.timezone = "Europe/London";
    rerender();
    expect(result.current.source.timezone).toBe("Europe/London");
  });

  it("shows both labelled groups, selects the first manual member, and exposes one current link", async () => {
    const user = userEvent.setup();
    const manualItems = [watchlistItem(ASSET_B, "ZZZZ", 0), watchlistItem(ASSET_A, "AAAA", 1)];
    const watchlistController = loadedWatchlist(manualItems);
    const portfolioController = loadedPortfolio([position(ASSET_C, "MSFT")]);
    mocks.useWatchlist.mockReturnValue(watchlistController);
    mocks.usePortfolio.mockReturnValue(portfolioController);
    mocks.pathname = "/watchlist";

    const view = render(marketFrame(<h1>Watchlist entry</h1>));

    expect(screen.getByRole("navigation", { name: "Portfolio navigation" })).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Watchlist navigation" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Portfolio navigation items" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Watchlist navigation items" })).toBeVisible();
    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith(`/watchlist/${manualItems[0]!.asset.id}`),
    );

    mocks.pathname = `/watchlist/${manualItems[0]!.asset.id}`;
    view.rerender(marketFrame(<h1>{manualItems[0]!.asset.displaySymbol} research</h1>));

    const currentLinks = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(currentLinks).toHaveLength(1);
    expect(currentLinks[0]).toHaveAttribute("href", `/watchlist/${manualItems[0]!.asset.id}`);
    expect(screen.getByRole("link", { name: /AAAA/i })).not.toHaveAttribute("aria-current");

    await user.click(screen.getByRole("button", { name: /^Refresh$/u }));
    await waitFor(() => expect(watchlistController.refresh).toHaveBeenCalledOnce());
    expect(portfolioController.mutate).toHaveBeenCalledOnce();
    expect(mocks.mutateCache).toHaveBeenCalledWith(`/api/v1/assets/${manualItems[0]!.asset.id}`);
  });

  it("classifies member and non-member research with unavailable values and coherent action busy states", async () => {
    const user = userEvent.setup();
    const member = watchlistItem(ASSET_A, "AAPL", 0, {
      price: null,
      change: null,
      percent: null,
    });
    const removePending = deferred<void>();
    const addPending = deferred<void>();
    const memberWatchlist = loadedWatchlist([member]);
    memberWatchlist.remove.mockReturnValueOnce(removePending.promise);
    memberWatchlist.add.mockReturnValueOnce(addPending.promise);
    mocks.useWatchlist.mockReturnValue(memberWatchlist);
    mocks.usePortfolio.mockReturnValue(loadedPortfolio([]));
    mocks.useAssetResearch.mockReturnValue(researchController(member.asset));
    mocks.pathname = `/watchlist/${ASSET_A}`;

    const view = render(marketFrame(<AssetResearchWorkspace assetId={ASSET_A} />));

    expect(screen.getByText("Watchlist member")).toHaveAttribute("data-membership", "member");
    const current = screen.getByRole("link", { name: /AAPL/i });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(within(current).getAllByLabelText("Unavailable")).not.toHaveLength(0);

    await user.click(screen.getByRole("button", { name: /Manage/i }));
    expect(screen.getByRole("button", { name: "Move AAPL up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove AAPL from Watchlist" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /^Remove$/i }));
    expect(screen.getByRole("button", { name: /Removing…/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Refresh research/i })).toBeDisabled();
    removePending.resolve();
    await waitFor(() => expect(memberWatchlist.remove).toHaveBeenCalledWith(ASSET_A));

    const nonMemberWatchlist = loadedWatchlist([]);
    nonMemberWatchlist.add.mockReturnValueOnce(addPending.promise);
    mocks.useWatchlist.mockReturnValue(nonMemberWatchlist);
    view.rerender(marketFrame(<AssetResearchWorkspace assetId={ASSET_A} />));
    expect(screen.getByText("Not in Watchlist")).toHaveAttribute("data-membership", "non-member");
    expect(screen.queryByRole("link", { name: /AAPL/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Add to Watchlist/i }));
    expect(screen.getByRole("button", { name: /Adding…/i })).toBeDisabled();
    addPending.resolve();
    await waitFor(() => expect(nonMemberWatchlist.add).toHaveBeenCalledWith(ASSET_A));
  });

  it("keeps Overview and current-position selection complete, rejects prior identity, and restores Overview after closure", async () => {
    const user = userEvent.setup();
    const priorPosition: PositionDetailDto = {
      position: position(ASSET_B, "OLD"),
      ledger: [],
      thesis: null,
      targets: [],
    };
    mocks.useSWR.mockReturnValue({
      data: envelope(priorPosition),
      error: undefined,
      isLoading: false,
      isValidating: true,
      mutate: vi.fn().mockResolvedValue(undefined),
    });
    const { usePosition: useActualPosition } = await vi.importActual<
      typeof import("@/features/portfolio/use-position")
    >("@/features/portfolio/use-position");
    const priorIdentity = renderHook(() => useActualPosition(ASSET_A, 60));
    expect(priorIdentity.result.current.data).toBeUndefined();
    priorIdentity.unmount();

    const currentPosition = position(ASSET_A, "AAPL");
    const watchlistController = loadedWatchlist([]);
    const portfolioController = loadedPortfolio([currentPosition], aggregate());
    mocks.useWatchlist.mockReturnValue(watchlistController);
    mocks.usePortfolio.mockReturnValue(portfolioController);
    mocks.pathname = "/portfolio";
    const view = render(marketFrame(<h1>Portfolio Overview</h1>));

    const overview = screen.getByRole("link", { name: /Overview/i });
    expect(overview).toHaveAttribute("aria-current", "page");
    expect(within(overview).getByText("Calculated · Complete")).toBeVisible();

    mocks.pathname = `/portfolio/${ASSET_A}`;
    view.rerender(marketFrame(<h1>AAPL position</h1>));
    expect(screen.getByRole("link", { name: /AAPL/i })).toHaveAttribute("aria-current", "page");
    expect(overview).not.toHaveAttribute("aria-current");

    await user.click(screen.getByRole("button", { name: /^Refresh$/u }));
    await waitFor(() => expect(watchlistController.refresh).toHaveBeenCalledOnce());
    expect(portfolioController.mutate).toHaveBeenCalledOnce();
    expect(mocks.mutateCache).toHaveBeenCalledWith(`/api/v1/assets/${ASSET_A}`);
    expect(mocks.mutateCache).toHaveBeenCalledWith(`/api/v1/positions/${ASSET_A}`);

    mocks.replace.mockClear();
    mocks.usePortfolio.mockReturnValue(loadedPortfolio([], aggregate()));
    view.rerender(marketFrame(<h1>Closing position</h1>));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/portfolio"));
    expect(
      screen.getByText("That position is no longer current. Portfolio Overview has been restored."),
    ).toHaveTextContent(
      "That position is no longer current. Portfolio Overview has been restored.",
    );

    mocks.pathname = "/portfolio";
    view.rerender(marketFrame(<h1>Restored Portfolio Overview</h1>));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Restored Portfolio Overview" })).toHaveFocus(),
    );
  });

  it("keeps dense long-row, freshness, completeness, provenance, and authorship semantics non-color-only", () => {
    const longName =
      "A deliberately long issuer name that must remain available even when the compact row truncates visually";
    const longValue = "12345678901234567890.1234";
    const staleMember = watchlistItem(ASSET_A, "VERYLONGSYMBOL", 0, {
      cacheState: "STALE",
      name: longName,
      price: longValue,
      change: "0.0000",
      percent: "0.0000",
    });
    const unavailableMember = watchlistItem(ASSET_B, "NONE", 1, {
      cacheState: "UNAVAILABLE",
      price: null,
      change: null,
      percent: null,
    });
    const unchangedPosition = position(ASSET_C, "MSFT", {
      cacheState: "CACHED",
      marketValue: longValue,
      unrealized: "0.0000",
      unrealizedPercent: "0.0000",
    });
    mocks.useWatchlist.mockReturnValue(loadedWatchlist([staleMember, unavailableMember]));
    mocks.usePortfolio.mockReturnValue(
      loadedPortfolio([unchangedPosition], aggregate(false, { missingCurrencies: ["JPY"] })),
    );
    mocks.pathname = `/portfolio/${ASSET_C}`;

    const analyst: AnalystTargetDto = {
      currency: "USD",
      low: "300.0000",
      mean: "350.0000",
      median: "348.0000",
      high: "400.0000",
      analystCount: 42,
      source: "Yahoo Finance",
      asOf: GENERATED_AT,
      horizon: "12 months",
    };
    const analystState: AsyncRegionState<AnalystTargetDto> = {
      kind: "success",
      data: analyst,
      provenance: {
        sourceLabel: "Yahoo Finance cache",
        sourceObservedAt: GENERATED_AT,
        retrievedAt: GENERATED_AT,
        lastSuccessAt: GENERATED_AT,
        session: "REGULAR",
        freshness: "CACHED",
        sourceClass: "persistedLocalCache",
      },
    };
    const plan = {
      thesis: null,
      targets: [],
      thesisLoading: false,
      targetsLoading: false,
      thesisError: undefined,
      targetsError: undefined,
      reloadThesis: vi.fn(),
      reloadTargets: vi.fn(),
      saveThesis: vi.fn(),
      createTarget: vi.fn(),
      updateTarget: vi.fn(),
      changeTargetStatus: vi.fn(),
      deleteTarget: vi.fn(),
    } as unknown as PositionPlanController;

    render(
      marketFrame(
        <>
          <h1>Position intelligence</h1>
          <PositionRail analystTarget={analystState} onRetry={vi.fn()} />
          <ThesisPanel plan={plan} />
        </>,
      ),
    );

    expect(screen.getByRole("region", { name: "Portfolio navigation items" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Watchlist navigation items" })).toBeVisible();
    expect(screen.getByTitle(longName)).toHaveTextContent(longName);
    expect(screen.getAllByTitle(`${longValue} USD`).length).toBeGreaterThan(0);
    expect(screen.getByText("Provider · Stale · Regular")).toBeVisible();
    expect(screen.getByText("Provider · Cached · Regular")).toBeVisible();
    expect(screen.getByText("Calculated · Incomplete · Missing JPY")).toBeVisible();
    expect(screen.getAllByText("Unchanged").length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("Unavailable").length).toBeGreaterThan(0);
    expect(screen.getByText("Provider-sourced")).toBeVisible();
    expect(screen.getByText("User-entered")).toBeVisible();

    const selectedPosition = screen.getByRole("link", { name: /MSFT/i });
    const focusedWatchlistItem = screen.getByRole("link", { name: /VERYLONGSYMBOL/i });
    focusedWatchlistItem.focus();
    expect(focusedWatchlistItem).toHaveFocus();
    expect(selectedPosition).toHaveAttribute("aria-current", "page");
    expect(focusedWatchlistItem).not.toHaveAttribute("aria-current");
  });

  it("restores direct and history-backed current routes, retries bounded resource failures, and keeps private state out of history", async () => {
    const user = userEvent.setup();
    const privateContext = {
      note: "my private investment note",
      value: "123456789.1234",
      etag: "watchlist-etag-secret",
      providerPayload: "provider-payload-secret",
      mutationAuthority: "reset-confirmation-authority",
    };
    const privateDetail = (heading: string) => (
      <section data-testid="private-detail-context">
        <h1>{heading}</h1>
        <p>{privateContext.note}</p>
        <output>{privateContext.value}</output>
        <span
          data-etag={privateContext.etag}
          data-provider-payload={privateContext.providerPayload}
          data-mutation-authority={privateContext.mutationAuthority}
        />
      </section>
    );
    const watchlistItems = [watchlistItem(ASSET_A, "AAPL", 0), watchlistItem(ASSET_B, "MSFT", 1)];
    mocks.useWatchlist.mockReturnValue(loadedWatchlist(watchlistItems));
    mocks.usePortfolio.mockReturnValue(loadedPortfolio([position(ASSET_C, "NVDA")]));
    mocks.pathname = `/watchlist/${ASSET_A}`;
    const view = render(marketFrame(privateDetail("AAPL direct research")));

    const assertCurrentHref = (href: string) => {
      const currentLinks = screen
        .getAllByRole("link")
        .filter((link) => link.getAttribute("aria-current") === "page");
      expect(currentLinks).toHaveLength(1);
      expect(currentLinks[0]).toHaveAttribute("href", href);
    };
    assertCurrentHref(`/watchlist/${ASSET_A}`);
    expect(screen.getByTestId("private-detail-context")).toHaveTextContent(privateContext.note);
    expect(screen.getByTestId("private-detail-context")).toHaveTextContent(privateContext.value);

    mocks.pathname = `/portfolio/${ASSET_C}`;
    view.rerender(marketFrame(privateDetail("NVDA position")));
    assertCurrentHref(`/portfolio/${ASSET_C}`);

    mocks.pathname = `/watchlist/${ASSET_A}`;
    view.rerender(marketFrame(privateDetail("AAPL restored by Back")));
    assertCurrentHref(`/watchlist/${ASSET_A}`);

    mocks.pathname = `/portfolio/${ASSET_C}`;
    view.rerender(marketFrame(privateDetail("NVDA restored by Forward")));
    assertCurrentHref(`/portfolio/${ASSET_C}`);

    const publicNavigationState = JSON.stringify({
      hrefs: screen.getAllByRole("link").map((link) => link.getAttribute("href")),
      history: window.history.state,
      pushes: mocks.navigate.mock.calls,
      replacements: mocks.replace.mock.calls,
    });
    for (const privateValue of Object.values(privateContext)) {
      expect(publicNavigationState).not.toContain(privateValue);
    }
    view.unmount();

    mocks.replace.mockClear();
    mocks.getApi
      .mockRejectedValueOnce(
        new Error("Read failed at C:\\Users\\investor\\private-ledger.sqlite: secret-token"),
      )
      .mockResolvedValueOnce(envelope({ asset: asset(ASSET_A, "AAPL") }));
    render(
      <WorkspaceNoticeProvider>
        <WorkspaceResourceBoundary route={{ kind: "assetResearch", assetId: ASSET_A }}>
          <h1>Resolved AAPL research</h1>
        </WorkspaceResourceBoundary>
      </WorkspaceNoticeProvider>,
    );

    const failure = await screen.findByRole("region", { name: "Workspace read error" });
    expect(failure).not.toHaveTextContent("C:\\Users\\investor");
    expect(failure).not.toHaveTextContent("secret-token");
    expect(mocks.replace).not.toHaveBeenCalled();
    await user.click(within(failure).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Resolved AAPL research" })).toBeVisible();
    expect(mocks.getApi).toHaveBeenCalledTimes(2);
  });

  it("rejects delayed cross-asset payloads and coordinates matching research and snapshot refresh", async () => {
    const detailMutate = vi.fn().mockResolvedValue(undefined);
    const chartMutate = vi.fn().mockResolvedValue(undefined);
    const newsMutate = vi.fn().mockResolvedValue(undefined);
    const positionMutate = vi.fn().mockResolvedValue(undefined);
    let delayedDetail = detail(ASSET_A, "AAPL");
    let delayedChart: ChartDto = {
      ...chart(ASSET_A),
      cache: cache("FRESH", {
        fallback: {
          attemptedProvider: "IBKR",
          reasonCode: "IBKR_LOGIN_REQUIRED",
        },
      }),
      bars: [
        {
          time: "2026-07-14",
          open: "300.0000",
          high: "315.0000",
          low: "299.0000",
          close: "314.9800",
          adjustedClose: "314.9800",
          volume: "1000000",
        },
      ],
    };
    let delayedNews: NewsDto = {
      ...news(ASSET_A),
      items: [
        {
          id: "news-a",
          headline: "AAPL headline",
          publisher: "Example publisher",
          publishedAt: GENERATED_AT,
          summary: null,
          articleUrl: "https://example.com/aapl",
          articleHost: "example.com",
          thumbnailUrl: null,
          source: "Yahoo Finance",
          classification: "PROVIDER_SOURCED",
        },
      ],
    };
    let delayedPosition: PositionDetailDto = {
      position: position(ASSET_A, "AAPL"),
      ledger: [],
      thesis: null,
      targets: [],
    };

    mocks.useSWR.mockImplementation((key: string | null) => {
      if (key?.startsWith(`/api/v1/positions/${ASSET_B}`)) {
        return {
          data: envelope(delayedPosition),
          error: undefined,
          isLoading: false,
          isValidating: true,
          mutate: positionMutate,
        };
      }
      if (key?.includes("/chart?")) {
        return {
          data: delayedChart,
          error: undefined,
          isLoading: false,
          isValidating: true,
          mutate: chartMutate,
        };
      }
      if (key?.includes("/news?")) {
        return {
          data: delayedNews,
          error: undefined,
          isLoading: false,
          isValidating: true,
          mutate: newsMutate,
        };
      }
      return {
        data: delayedDetail,
        error: undefined,
        isLoading: false,
        isValidating: true,
        mutate: detailMutate,
      };
    });
    mocks.mutateApi.mockResolvedValue(envelope({ outcomes: [] }));

    const { useAssetResearch: useActualResearch } = await vi.importActual<
      typeof import("@/features/research/use-asset-research")
    >("@/features/research/use-asset-research");
    const { usePosition: useActualPosition } = await vi.importActual<
      typeof import("@/features/portfolio/use-position")
    >("@/features/portfolio/use-position");
    const research = renderHook(() => useActualResearch(ASSET_B, 60));
    const selectedPosition = renderHook(() => useActualPosition(ASSET_B, 60));

    expect(research.result.current.asset).toBeUndefined();
    expect(research.result.current.chart.kind).toBe("initialLoading");
    expect(research.result.current.news.kind).toBe("initialLoading");
    expect(selectedPosition.result.current.data).toBeUndefined();

    delayedDetail = detail(ASSET_B, "MSFT");
    delayedChart = {
      ...delayedChart,
      assetId: ASSET_B,
      bars: delayedChart.bars.map((bar) => ({ ...bar, close: "448.3700" })),
    };
    delayedNews = {
      ...delayedNews,
      assetId: ASSET_B,
      items: delayedNews.items.map((item) => ({
        ...item,
        id: "news-b",
        headline: "MSFT headline",
      })),
    };
    delayedPosition = {
      ...delayedPosition,
      position: position(ASSET_B, "MSFT"),
    };
    research.rerender();
    selectedPosition.rerender();

    expect(research.result.current.asset?.id).toBe(ASSET_B);
    expect(research.result.current.chart).toMatchObject({
      kind: "refreshing",
      data: { assetId: ASSET_B },
      provenance: { fallbackReason: "IBKR login required" },
    });
    expect(research.result.current.news).toMatchObject({
      kind: "refreshing",
      data: { assetId: ASSET_B },
    });
    expect(selectedPosition.result.current.data?.position.asset.id).toBe(ASSET_B);

    await act(async () => research.result.current.refresh());
    expect(mocks.mutateApi).toHaveBeenCalledWith(`/api/v1/assets/${ASSET_B}/refresh`, "POST", {
      sections: [
        "QUOTE",
        "CHART",
        "FUNDAMENTALS",
        "DIVIDENDS",
        "ANALYST_TARGETS",
        "EARNINGS",
        "NEWS",
      ],
    });
    expect(detailMutate).toHaveBeenCalled();
    expect(chartMutate).toHaveBeenCalled();
    expect(newsMutate).toHaveBeenCalled();
    expect(mocks.mutateCache).toHaveBeenCalledWith("/api/v1/watchlist");
    expect(mocks.mutateCache).toHaveBeenCalledWith("/api/v1/portfolio");
  });

  it("guards programmatic research navigation through Stay and Discard without bypass", async () => {
    const user = userEvent.setup();
    const candidate: AssetSearchResultDto = {
      provider: "YAHOO",
      providerSymbol: "AAPL",
      displaySymbol: "AAPL",
      name: "Apple Inc.",
      assetType: "US_STOCK",
      exchangeCode: "NMS",
      exchangeName: "Nasdaq Global Select Market",
      exchangeTimezone: "America/New_York",
      currency: "USD",
      identityStatus: "CONFIRMED",
      existingAssetId: ASSET_A,
    };
    const searchResponse: AssetSearchDto = {
      query: "AAPL",
      candidates: [candidate],
      cache: cache(),
    };
    mocks.getApi.mockResolvedValue(envelope(searchResponse));
    mocks.mutateApi.mockResolvedValue(envelope(asset(ASSET_A, "AAPL", "Apple Inc.")));
    const discardDraft = vi.fn();
    const searchOpenChange = vi.fn();

    const renderGuardedSearch = () => {
      const focusRef = createRef<HTMLButtonElement>();
      const searchReturnRef = createRef<HTMLElement>();
      return render(
        <DirtyNavigationProvider
          dirty
          draftKind="thesis"
          focusTargetRef={focusRef}
          historyAdapter={historyAdapter(`/portfolio/${ASSET_B}`)}
          onDiscard={discardDraft}
          onNavigate={mocks.navigate}
        >
          <button ref={focusRef} type="button">
            Thesis editor target
          </button>
          <GlobalAssetSearch
            open
            onOpenChange={searchOpenChange}
            returnFocusRef={searchReturnRef}
          />
        </DirtyNavigationProvider>,
      );
    };

    const stayView = renderGuardedSearch();
    await user.type(screen.getByLabelText("Symbol or company name"), "AAPL");
    expect(await screen.findByText("Apple Inc.", {}, { timeout: 2_000 })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Open research" }));
    const stayPrompt = await screen.findByRole("dialog", { name: "Unsaved changes" });
    expect(mocks.navigate).not.toHaveBeenCalled();
    await user.click(within(stayPrompt).getByRole("button", { name: "Stay" }));
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(discardDraft).not.toHaveBeenCalled();
    stayView.unmount();

    mocks.navigate.mockClear();
    mocks.getApi.mockResolvedValue(envelope(searchResponse));
    mocks.mutateApi.mockResolvedValue(envelope(asset(ASSET_A, "AAPL", "Apple Inc.")));
    renderGuardedSearch();
    await user.type(screen.getByLabelText("Symbol or company name"), "AAPL");
    expect(await screen.findByText("Apple Inc.", {}, { timeout: 2_000 })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Open research" }));
    const discardPrompt = await screen.findByRole("dialog", { name: "Unsaved changes" });
    await user.click(within(discardPrompt).getByRole("button", { name: "Discard and leave" }));
    expect(discardDraft).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith(`/watchlist/${ASSET_A}`);
  });
});
