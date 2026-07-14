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
  it("rounds money for display without binary floating-point coercion", () => {
    render(<MoneyValue value="12345678901234567890.123456000" currency="USD" />);

    expect(screen.getByText("12,345,678,901,234,567,890.12 USD")).toBeVisible();
    expect(screen.getByTitle("12345678901234567890.123456000 USD")).toBeVisible();
  });

  it("distinguishes unavailable and not-applicable money without fabricating zero", () => {
    const { rerender } = render(<MoneyValue value={null} currency="USD" />);

    expect(screen.getByLabelText("Unavailable")).toHaveTextContent("—");
    expect(document.body).not.toHaveTextContent(/\b0(?:\.0+)?\b/u);

    rerender(<MoneyValue value={null} currency="USD" missing="notApplicable" />);
    expect(screen.getByLabelText("Not applicable")).toHaveTextContent("—");
  });

  it.each([
    { value: "7.5000", percent: "1.2500", displayed: "7.5 (1.25%)", label: "Gain", symbol: "▲" },
    {
      value: "-7.5000",
      percent: "-1.2500",
      displayed: "-7.5 (-1.25%)",
      label: "Loss",
      symbol: "▼",
    },
    { value: "0.0000", percent: "0.0000", displayed: "0 (0.00%)", label: "Unchanged", symbol: "●" },
  ] as const)(
    "shows $label with a visible non-color label and icon",
    ({ value, percent, displayed, label, symbol }) => {
      render(<ChangeValue value={value} percent={percent} />);

      const change = screen.getByText(label);
      expect(change).toBeVisible();
      expect(change.parentElement).toHaveTextContent(`${symbol} ${label} ${displayed}`);
    },
  );

  it("keeps an exact change while exposing a missing percent as unavailable", () => {
    render(<ChangeValue value="-1.2500" percent={null} currency="USD" />);

    expect(screen.getByText("-1.25 USD")).toBeVisible();
    expect(screen.getByLabelText("Percent unavailable")).toHaveTextContent("—");
    expect(document.body).not.toHaveTextContent(/\b0(?:\.0+)?%/u);
  });

  it("keeps an unavailable result distinct from zero and every directional state", () => {
    render(<ChangeValue value={null} percent={null} currency="USD" />);

    expect(screen.getByLabelText("Unavailable")).toHaveTextContent("—");
    expect(screen.queryByText(/^(?:Gain|Loss|Unchanged)$/u)).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/\b0(?:\.0+)?(?:\s+USD|%)/u);
  });

  it.each([
    ["999999999999999999999999.0001", "Gain", "▲"],
    ["-999999999999999999999999.0001", "Loss", "▼"],
    ["0.000000000000000000000000", "Unchanged", "●"],
  ] as const)(
    "classifies the exact decimal %s without JavaScript-number coercion",
    (value, label, symbol) => {
      render(<ChangeValue value={value} />);

      const direction = screen.getByText(label);
      expect(direction.parentElement).toHaveTextContent(`${symbol} ${label}`);
    },
  );

  it("renders extended-session price, movement, comparison basis, and exact provider time", () => {
    render(<ExtendedSession extended={postMarket} assetType="US_STOCK" currency="USD" />);

    const region = screen.getByRole("group", { name: "Post-market session" });
    expect(region).toHaveTextContent("Post-market");
    expect(region).toHaveTextContent("200.38 USD");
    expect(region).toHaveTextContent("Gain");
    expect(region).toHaveTextContent("0.25 USD (0.12%)");
    expect(region).toHaveTextContent("Compared with the latest regular-session close");
    expect(region.querySelector("time")).toHaveAttribute("datetime", postMarket.timestamp);
    expect(region).toHaveTextContent("Jul 15, 2026, 04:05:00 AM");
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
