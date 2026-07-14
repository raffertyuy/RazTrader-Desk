"use client";

import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { ChartInterval, ChartRange } from "@/lib/client/contracts/market-data";

import type { ChartToggle } from "../use-asset-research";

const ranges: readonly { readonly value: ChartRange; readonly label: string }[] = [
  { value: "ONE_MONTH", label: "1M" },
  { value: "THREE_MONTHS", label: "3M" },
  { value: "SIX_MONTHS", label: "6M" },
  { value: "YEAR_TO_DATE", label: "YTD" },
  { value: "ONE_YEAR", label: "1Y" },
  { value: "FIVE_YEARS", label: "5Y" },
  { value: "MAX", label: "MAX" },
];

const compactRanges = ranges.filter((range) =>
  ["ONE_MONTH", "YEAR_TO_DATE", "ONE_YEAR", "FIVE_YEARS", "MAX"].includes(range.value),
);

const intervals: readonly { readonly value: ChartInterval; readonly label: string }[] = [
  { value: "5m", label: "5 min" },
  { value: "15m", label: "15 min" },
  { value: "1h", label: "1 hour" },
  { value: "1d", label: "1 day" },
  { value: "1wk", label: "1 week" },
  { value: "1mo", label: "1 month" },
];

const indicators: readonly { readonly value: ChartToggle; readonly label: string }[] = [
  { value: "volume", label: "Volume" },
  { value: "sma20", label: "SMA 20" },
  { value: "sma50", label: "SMA 50" },
  { value: "sma200", label: "SMA 200" },
  { value: "ema20", label: "EMA 20" },
  { value: "rsi14", label: "RSI 14" },
  { value: "macd", label: "MACD" },
];

export interface ChartToolbarProps {
  readonly range: ChartRange;
  readonly interval: ChartInterval;
  readonly active: ReadonlySet<ChartToggle>;
  readonly onRange: (range: ChartRange) => void;
  readonly onInterval: (interval: ChartInterval) => void;
  readonly onToggle: (toggle: ChartToggle) => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onPanLeft: () => void;
  readonly onPanRight: () => void;
  readonly onReset: () => void;
  readonly compact?: boolean;
}

export function ChartToolbar({
  range,
  interval,
  active,
  onRange,
  onInterval,
  onToggle,
  onZoomIn,
  onZoomOut,
  onPanLeft,
  onPanRight,
  onReset,
  compact = false,
}: ChartToolbarProps) {
  return (
    <div role="toolbar" aria-label="Chart controls">
      <SegmentedControl
        label="Chart range"
        value={range}
        options={compact ? compactRanges : ranges}
        onChange={onRange}
      />
      {compact ? null : (
        <>
          <SegmentedControl
            label="Chart interval"
            value={interval}
            options={intervals}
            onChange={onInterval}
          />
          <div role="group" aria-label="Chart indicators">
            {indicators.map((indicator) => (
              <Button
                key={indicator.value}
                size="compact"
                variant="quiet"
                aria-pressed={active.has(indicator.value)}
                onClick={() => onToggle(indicator.value)}
              >
                {indicator.label}
              </Button>
            ))}
          </div>
          <div role="group" aria-label="Chart viewport">
            <Button size="compact" variant="quiet" onClick={onZoomIn}>
              Zoom in
            </Button>
            <Button size="compact" variant="quiet" onClick={onZoomOut}>
              Zoom out
            </Button>
            <Button size="compact" variant="quiet" onClick={onPanLeft}>
              Pan left
            </Button>
            <Button size="compact" variant="quiet" onClick={onPanRight}>
              Pan right
            </Button>
            <Button size="compact" variant="quiet" onClick={onReset}>
              Reset chart view
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export type { ChartToggle } from "../use-asset-research";
