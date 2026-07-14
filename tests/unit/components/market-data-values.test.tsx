import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChangeValue } from "@/features/market-data/change-value";
import { ExtendedSession } from "@/features/market-data/extended-session";
import { MoneyValue } from "@/features/market-data/money-value";
import type { ExtendedQuoteDto } from "@/lib/client/contracts/market-data";

const postMarket: ExtendedQuoteDto = {
  session: "POST_MARKET",
  price: "200.375000",
  change: "0.2500",
  changePercent: "0.1249",
  comparedWith: "REGULAR_CLOSE",
  timestamp: "2026-07-14T20:05:00.000Z",
};

describe("market-data value presentation", () => {
  it("renders money from the exact decimal string without rounding or numeric coercion", () => {
    render(<MoneyValue value="12345678901234567890.123456000" currency="USD" />);

    expect(screen.getByText("12345678901234567890.123456000 USD")).toBeVisible();
  });

  it("distinguishes unavailable and not-applicable money without fabricating zero", () => {
    const { rerender } = render(<MoneyValue value={null} currency="USD" />);

    expect(screen.getByLabelText("Unavailable")).toHaveTextContent("—");
    expect(document.body).not.toHaveTextContent(/\b0(?:\.0+)?\b/u);

    rerender(<MoneyValue value={null} currency="USD" missing="notApplicable" />);
    expect(screen.getByLabelText("Not applicable")).toHaveTextContent("—");
  });

  it.each([
    { value: "7.5000", percent: "1.2500", label: "Gain", symbol: "▲" },
    { value: "-7.5000", percent: "-1.2500", label: "Loss", symbol: "▼" },
    { value: "0.0000", percent: "0.0000", label: "Unchanged", symbol: "●" },
  ] as const)(
    "shows $label with a visible non-color label and icon",
    ({ value, percent, label, symbol }) => {
      render(<ChangeValue value={value} percent={percent} />);

      const change = screen.getByText(label);
      expect(change).toBeVisible();
      expect(change.parentElement).toHaveTextContent(`${symbol} ${label} ${value} (${percent}%)`);
    },
  );

  it("keeps an exact change while exposing a missing percent as unavailable", () => {
    render(<ChangeValue value="-1.2500" percent={null} currency="USD" />);

    expect(screen.getByText("-1.2500 USD")).toBeVisible();
    expect(screen.getByLabelText("Percent unavailable")).toHaveTextContent("—");
    expect(document.body).not.toHaveTextContent(/\b0(?:\.0+)?%/u);
  });

  it("renders extended-session price, movement, comparison basis, and exact provider time", () => {
    render(<ExtendedSession extended={postMarket} assetType="US_STOCK" currency="USD" />);

    const region = screen.getByRole("group", { name: "Post-market session" });
    expect(region).toHaveTextContent("Post-market");
    expect(region).toHaveTextContent("200.375000 USD");
    expect(region).toHaveTextContent("Gain");
    expect(region).toHaveTextContent("0.2500 (0.1249%)");
    expect(region).toHaveTextContent("Compared with the latest regular-session close");
    expect(within(region).getByText(postMarket.timestamp!)).toHaveAttribute(
      "datetime",
      postMarket.timestamp,
    );
  });

  it("keeps an available extended session while identifying unavailable fields", () => {
    render(
      <ExtendedSession
        extended={{
          ...postMarket,
          price: null,
          change: null,
          changePercent: null,
          timestamp: null,
        }}
        assetType="US_STOCK"
        currency="USD"
      />,
    );

    const region = screen.getByRole("group", { name: "Post-market session" });
    expect(within(region).getAllByLabelText("Unavailable")).toHaveLength(2);
    expect(region).toHaveTextContent("Provider time unavailable");
    expect(region).not.toHaveTextContent(/\b0(?:\.0+)?(?:\s+USD|%)/u);
  });

  it.each([
    ["FOREX", "Forex trades in a weekday market session."],
    ["SG_STOCK", "Extended-hours quotes do not apply to this Singapore-listed instrument."],
  ] as const)("explains why extended hours are not applicable to %s", (assetType, reason) => {
    render(<ExtendedSession extended={null} assetType={assetType} currency="USD" compact />);

    const state = screen.getByRole("group", { name: "Extended hours" });
    expect(within(state).getByText("Not applicable")).toBeVisible();
    expect(state).toHaveTextContent(reason);
  });

  it("keeps an inherently inapplicable Forex session distinct when the regular quote is absent", () => {
    render(<ExtendedSession extended={undefined} assetType="FOREX" currency="USD" />);

    const state = screen.getByRole("group", { name: "Extended hours" });
    expect(within(state).getByText("Not applicable")).toBeVisible();
    expect(state).toHaveTextContent("Forex trades in a weekday market session.");
    expect(state).not.toHaveTextContent("regular quote is unavailable");
  });

  it("distinguishes a missing US extended quote from an inapplicable session", () => {
    render(<ExtendedSession extended={null} assetType="US_STOCK" currency="USD" />);

    const state = screen.getByRole("group", { name: "Extended hours" });
    expect(within(state).getByText("Unavailable")).toBeVisible();
    expect(state).toHaveTextContent("The provider supplied no extended-hours quote.");
    expect(state).not.toHaveTextContent("Not applicable");
  });
});
