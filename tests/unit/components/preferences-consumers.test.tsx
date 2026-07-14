import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PreferencesDto } from "@/lib/client/contracts/preferences";

const mocks = vi.hoisted(() => ({
  mutateCache: vi.fn(),
  navigate: vi.fn(),
  reloadLatest: vi.fn(),
  save: vi.fn(),
  setTheme: vi.fn(),
  timezone: "UTC" as string,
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

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.navigate }) }));
vi.mock("swr", () => ({ useSWRConfig: () => ({ mutate: mocks.mutateCache }) }));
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
vi.mock("@/features/research/use-asset-research", () => ({
  useAssetResearch: mocks.useAssetResearch,
}));
vi.mock("@/features/portfolio/use-position", () => ({ usePosition: mocks.usePosition }));
vi.mock("@/features/ledger/use-ledger", () => ({ useLedger: mocks.useLedger }));
vi.mock("@/features/planning/use-position-plan", () => ({
  usePositionPlan: mocks.usePositionPlan,
}));

import { useImportWorkflow } from "@/features/import/use-import-workflow";
import { PositionWorkspace } from "@/features/portfolio/position-workspace";
import { SettingsDrawer } from "@/features/preferences/settings-drawer";
import { AssetResearchWorkspace } from "@/features/research/asset-research-workspace";
import { WatchlistWorkspace } from "@/features/watchlist/watchlist-workspace";

describe("preference consumers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.timezone = "UTC";
    mocks.save.mockResolvedValue(initialPreferences);
    mocks.useWatchlist.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      isValidating: false,
      mutate: vi.fn(),
      refresh: vi.fn(),
      remove: vi.fn(),
      reorder: vi.fn(),
    });
    const initialRegion = { kind: "initialLoading" };
    mocks.useAssetResearch.mockReturnValue({
      asset: undefined,
      quote: initialRegion,
      chart: initialRegion,
      fundamentals: initialRegion,
      analystTarget: initialRegion,
      earnings: initialRegion,
      dividends: initialRegion,
      news: initialRegion,
    });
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
    const watchlist = render(<WatchlistWorkspace />);
    expect(mocks.useWatchlist).toHaveBeenLastCalledWith(300);
    watchlist.unmount();

    const research = render(<AssetResearchWorkspace assetId="asset-1" />);
    expect(mocks.useAssetResearch).toHaveBeenLastCalledWith("asset-1", 60);
    research.unmount();

    const position = render(<PositionWorkspace assetId="asset-2" />);
    expect(mocks.usePosition).toHaveBeenLastCalledWith("asset-2", 60);
    expect(mocks.useAssetResearch).toHaveBeenLastCalledWith("asset-2", 60);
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
    expect(screen.getByRole("status")).toHaveTextContent(
      "Settings saved and active workspaces updated.",
    );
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
});
