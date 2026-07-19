import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  AsyncRegion,
  type AsyncRegionState,
  type ProvenanceView,
  type SafeIssue,
} from "@/components/ui/async-region";
import { provenanceFromCache } from "@/features/market-data/provenance";

interface QuoteView {
  readonly price: string;
  readonly currency: string;
}

const quote: QuoteView = { price: "448.37", currency: "USD" };

const freshProvenance: ProvenanceView = {
  sourceLabel: "Recorded fixture",
  sourceObservedAt: "2026-07-14T08:30:00.000Z",
  retrievedAt: "2026-07-14T08:30:05.000Z",
  lastSuccessAt: "2026-07-14T08:30:05.000Z",
  session: "REGULAR",
  freshness: "fresh",
  sourceClass: "fixture",
};

const staleProvenance: ProvenanceView = {
  sourceLabel: "Yahoo Finance cache",
  sourceObservedAt: "2026-07-14T07:30:00.000Z",
  retrievedAt: "2026-07-14T07:30:05.000Z",
  lastSuccessAt: "2026-07-14T07:30:05.000Z",
  session: "REGULAR",
  freshness: "stale",
  sourceClass: "persistedLocalCache",
};

function quoteRegion(state: AsyncRegionState<QuoteView>, onRetry = vi.fn()) {
  return (
    <AsyncRegion
      label="MSFT quote"
      state={state}
      emptyMessage="No quote data is available."
      onRetry={onRetry}
    >
      {({ data, isRefreshing }) => (
        <>
          <output aria-label="Last available price">
            {data.price} {data.currency}
          </output>
          <button type="button" disabled={isRefreshing}>
            Refresh quote
          </button>
          <button type="button">Open local ledger</button>
        </>
      )}
    </AsyncRegion>
  );
}

describe("AsyncRegion", () => {
  it("distinguishes initial loading and intentional empty states", () => {
    const { rerender } = render(quoteRegion({ kind: "initialLoading" }));

    expect(screen.getByRole("status")).toHaveTextContent("Loading MSFT quote…");
    expect(screen.queryByLabelText("Last available price")).not.toBeInTheDocument();

    rerender(quoteRegion({ kind: "empty" }));
    expect(screen.getByText("No quote data is available.")).toBeVisible();
    expect(screen.queryByText(/unavailable/i)).not.toBeInTheDocument();
  });

  it("retains prior data and provenance while refreshing and disables only duplicate refresh", () => {
    render(
      quoteRegion({
        kind: "refreshing",
        data: quote,
        provenance: freshProvenance,
      }),
    );

    expect(screen.getByLabelText("Last available price")).toHaveTextContent("448.37 USD");
    expect(screen.getByRole("status")).toHaveTextContent("Refreshing MSFT quote…");
    expect(screen.getByRole("button", { name: "Refresh quote" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Open local ledger" })).toBeEnabled();

    const provenance = screen.getByLabelText("Market data provenance");
    expect(provenance).toHaveTextContent("Recorded fixture");
    expect(provenance).toHaveTextContent(/fixture/i);
    expect(provenance).toHaveTextContent(/fresh/i);
    expect(provenance).toHaveTextContent(/regular/i);
    expect(provenance.querySelector('time[datetime="2026-07-14T08:30:00.000Z"]')).not.toBeNull();
    expect(provenance).not.toHaveTextContent(/live/i);
  });

  it("keeps the last valid value and inline last-success provenance when stale", () => {
    render(
      quoteRegion({
        kind: "stale",
        data: quote,
        provenance: staleProvenance,
        issue: {
          code: "PROVIDER_UNAVAILABLE",
          message: "Refresh failed; the last successful quote is retained.",
        },
      }),
    );

    expect(screen.getByLabelText("Last available price")).toHaveTextContent("448.37 USD");
    expect(screen.queryByText(/0\.00 USD/)).not.toBeInTheDocument();

    const provenance = screen.getByLabelText("Market data provenance");
    expect(provenance).toHaveTextContent("Yahoo Finance cache");
    expect(provenance).toHaveTextContent(/persisted local cache/i);
    expect(provenance).toHaveTextContent(/stale/i);
    expect(provenance).toHaveTextContent(/source observation/i);
    expect(provenance).toHaveTextContent(/last success/i);
    expect(provenance.querySelector('time[datetime="2026-07-14T07:30:05.000Z"]')).not.toBeNull();
    expect(
      screen.getByText("Refresh failed; the last successful quote is retained."),
    ).toBeVisible();
  });

  it("labels a privacy-blocked IBKR attempt without misreporting maintenance", () => {
    const provenance = provenanceFromCache({
      provider: "YAHOO",
      sourceLabel: "Yahoo Finance (unofficial)",
      sourceTimestamp: "2026-07-14T07:30:00.000Z",
      retrievedAt: "2026-07-14T07:30:05.000Z",
      lastSuccessfulAt: "2026-07-14T07:30:05.000Z",
      freshUntil: "2026-07-14T07:31:05.000Z",
      staleSince: null,
      state: "FRESH",
      session: "REGULAR",
      ageSeconds: 5,
      revalidating: false,
      lastError: null,
      fallback: {
        attemptedProvider: "IBKR",
        reasonCode: "IBKR_PRIVACY_REVIEW_REQUIRED",
      },
    });

    render(quoteRegion({ kind: "success", data: quote, provenance }));

    const rendered = screen.getByLabelText("Market data provenance");
    expect(rendered).toHaveTextContent("Yahoo fallback");
    expect(rendered).toHaveTextContent("IBKR market data disabled pending privacy review");
    expect(rendered).not.toHaveTextContent("gateway unavailable or resetting");
  });

  it("renders unavailable and not-applicable values explicitly instead of numeric zero", () => {
    const { rerender } = render(
      quoteRegion({
        kind: "unavailable",
        reason: { code: "QUOTE_MISSING", message: "No provider quote is available." },
      }),
    );

    expect(screen.getByText("Unavailable")).toBeVisible();
    expect(screen.getByText("No provider quote is available.")).toBeVisible();
    expect(screen.queryByLabelText("Last available price")).not.toBeInTheDocument();
    expect(screen.queryByText(/(?:\$|USD\s*)?0(?:\.00)?/)).not.toBeInTheDocument();

    rerender(
      quoteRegion({
        kind: "notApplicable",
        reason: { code: "NOT_APPLICABLE", message: "This metric does not apply to forex." },
      }),
    );
    expect(screen.getByText("Not applicable")).toBeVisible();
    expect(screen.getByText("This metric does not apply to forex.")).toBeVisible();
    expect(screen.queryByLabelText("Last available price")).not.toBeInTheDocument();
  });

  it("renders only bounded public issue fields and offers recovery without leaking private detail", async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    const issue = {
      code: "LOCAL_READ_FAILED",
      message: "The local quote could not be read.",
      stack: "Error at C:\\Users\\investor\\private-ledger.ts:42",
      privateDetails: "authorization: secret-value",
    } as SafeIssue;

    render(
      quoteRegion(
        {
          kind: "recoverableError",
          issue,
        },
        retry,
      ),
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("The local quote could not be read.");
    expect(alert).not.toHaveTextContent("C:\\Users\\investor");
    expect(alert).not.toHaveTextContent("secret-value");
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
