"use client";

import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import type {
  AssetType,
  ChartBarDto,
  ChartDto,
  ChartInterval,
  ChartRange,
} from "@/lib/client/contracts/market-data";
import { formatInteger, formatPrice } from "@/lib/presentation/numbers";

import type { ChartToggle } from "../use-asset-research";
import { ChartToolbar } from "./chart-toolbar";
import { ChartValuesTable } from "./chart-values-table";

export type { ChartToggle } from "../use-asset-research";

type LineKey = "sma20" | "sma50" | "sma200" | "ema20" | "rsi14" | "macd" | "macdSignal";
type HistogramKey = "volume" | "macdHistogram";

interface ChartRuntime {
  readonly api: IChartApi;
  readonly candles: ISeriesApi<"Candlestick">;
  readonly lines: Partial<Record<LineKey, ISeriesApi<"Line">>>;
  readonly histograms: Partial<Record<HistogramKey, ISeriesApi<"Histogram">>>;
  readonly crosshairHandler: (parameter: MouseEventParams<Time>) => void;
  readonly resizeObserver: ResizeObserver;
  macdPane: number | null;
  fittedDataKey: string | null;
}

interface TooltipState {
  readonly text: string;
  readonly left: number;
  readonly top: number;
}

interface ChartColors {
  readonly background: string;
  readonly text: string;
  readonly border: string;
  readonly borderStrong: string;
  readonly positive: string;
  readonly negative: string;
}

interface ChartPricePoint {
  readonly time: string;
  readonly value: string;
}

interface IndicatorPoint {
  readonly time: string;
  readonly value: number;
}

interface MacdResult {
  readonly macd: readonly IndicatorPoint[];
  readonly signal: readonly IndicatorPoint[];
  readonly histogram: readonly IndicatorPoint[];
}

function numericPoints(points: readonly ChartPricePoint[]): readonly IndicatorPoint[] {
  return points.map((point) => {
    const value = Number(point.value);
    if (!Number.isFinite(value)) throw new TypeError("Chart observation must be finite.");
    return { time: point.time, value };
  });
}

function calculateSma(
  points: readonly ChartPricePoint[],
  period: number,
): readonly IndicatorPoint[] {
  const values = numericPoints(points);
  if (values.length < period) return [];

  const output: IndicatorPoint[] = [];
  let runningSum = 0;
  for (let index = 0; index < values.length; index += 1) {
    runningSum += values[index]!.value;
    if (index >= period) runningSum -= values[index - period]!.value;
    if (index >= period - 1) {
      output.push({ time: values[index]!.time, value: runningSum / period });
    }
  }
  return output;
}

function emaFromValues(
  points: readonly IndicatorPoint[],
  period: number,
): readonly IndicatorPoint[] {
  if (points.length < period) return [];

  let seed = 0;
  for (let index = 0; index < period; index += 1) seed += points[index]!.value;
  let current = seed / period;
  const multiplier = 2 / (period + 1);
  const output: IndicatorPoint[] = [{ time: points[period - 1]!.time, value: current }];

  for (let index = period; index < points.length; index += 1) {
    current = (points[index]!.value - current) * multiplier + current;
    output.push({ time: points[index]!.time, value: current });
  }
  return output;
}

function calculateEma(
  points: readonly ChartPricePoint[],
  period: number,
): readonly IndicatorPoint[] {
  return emaFromValues(numericPoints(points), period);
}

function rsiValue(averageGain: number, averageLoss: number): number {
  if (averageGain === 0 && averageLoss === 0) return 50;
  if (averageLoss === 0) return 100;
  if (averageGain === 0) return 0;
  return 100 - 100 / (1 + averageGain / averageLoss);
}

function calculateRsi(
  points: readonly ChartPricePoint[],
  period: number,
): readonly IndicatorPoint[] {
  const values = numericPoints(points);
  if (values.length <= period) return [];

  let gainSum = 0;
  let lossSum = 0;
  for (let index = 1; index <= period; index += 1) {
    const change = values[index]!.value - values[index - 1]!.value;
    if (change > 0) gainSum += change;
    else if (change < 0) lossSum += Math.abs(change);
  }

  let averageGain = gainSum / period;
  let averageLoss = lossSum / period;
  const output: IndicatorPoint[] = [
    { time: values[period]!.time, value: rsiValue(averageGain, averageLoss) },
  ];

  for (let index = period + 1; index < values.length; index += 1) {
    const change = values[index]!.value - values[index - 1]!.value;
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;
    averageGain = (averageGain * (period - 1) + gain) / period;
    averageLoss = (averageLoss * (period - 1) + loss) / period;
    output.push({ time: values[index]!.time, value: rsiValue(averageGain, averageLoss) });
  }
  return output;
}

function calculateMacd(points: readonly ChartPricePoint[]): MacdResult {
  const values = numericPoints(points);
  const fast = emaFromValues(values, 12);
  const slow = emaFromValues(values, 26);
  const fastOffset = 14;
  const macd = slow.map((slowPoint, index) => ({
    time: slowPoint.time,
    value: fast[index + fastOffset]!.value - slowPoint.value,
  }));
  const signal = emaFromValues(macd, 9);
  const histogram = signal.map((signalPoint, index) => ({
    time: signalPoint.time,
    value: macd[index + 8]!.value - signalPoint.value,
  }));
  return { histogram, macd, signal };
}

function chartTime(value: string): UTCTimestamp {
  return Math.floor(Date.parse(value) / 1_000) as UTCTimestamp;
}

function cssToken(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value === "" ? fallback : value;
}

function chartColors(): ChartColors {
  const dark = document.documentElement.dataset.theme === "dark";
  return {
    background: cssToken("--surface", dark ? "#1c2229" : "#faf9f6"),
    text: cssToken("--text-muted", dark ? "#b4bbc3" : "#59616b"),
    border: cssToken("--border", dark ? "#39414b" : "#d1ccc2"),
    borderStrong: cssToken("--border-strong", dark ? "#646e79" : "#9b958b"),
    positive: cssToken("--positive", dark ? "#66c7a0" : "#0a6b50"),
    negative: cssToken("--negative", dark ? "#f18a82" : "#a33d37"),
  };
}

function themeOptions(colors: ChartColors) {
  return {
    layout: {
      background: { type: ColorType.Solid, color: colors.background },
      textColor: colors.text,
      attributionLogo: true,
    },
    grid: {
      vertLines: { color: colors.border },
      horzLines: { color: colors.border },
    },
    timeScale: { visible: true, borderColor: colors.borderStrong },
    rightPriceScale: { visible: true, borderColor: colors.borderStrong },
  } as const;
}

function removeSeries<T extends SeriesType>(api: IChartApi, series: ISeriesApi<T>): void {
  api.removeSeries(series as ISeriesApi<SeriesType>);
}

function removeLine(runtime: ChartRuntime, key: LineKey): void {
  const series = runtime.lines[key];
  if (series === undefined) return;
  removeSeries(runtime.api, series);
  delete runtime.lines[key];
}

function removeHistogram(runtime: ChartRuntime, key: HistogramKey): void {
  const series = runtime.histograms[key];
  if (series === undefined) return;
  removeSeries(runtime.api, series);
  delete runtime.histograms[key];
}

function syncLine(
  runtime: ChartRuntime,
  key: LineKey,
  enabled: boolean,
  values: readonly IndicatorPoint[],
  title: string,
  color: string,
  pane = 0,
): void {
  if (!enabled || values.length === 0) {
    removeLine(runtime, key);
    return;
  }
  const series =
    runtime.lines[key] ??
    runtime.api.addSeries(
      LineSeries,
      { color, lineWidth: 2, priceLineVisible: false, lastValueVisible: pane > 0, title },
      pane,
    );
  runtime.lines[key] = series;
  series.applyOptions({ color, title });
  series.setData(
    values.map((point) => ({ time: chartTime(point.time) as Time, value: point.value })),
  );
}

function keyboardPointText(
  bar: ChartBarDto,
  index: number,
  count: number,
  currency: string,
  assetType: AssetType,
): string {
  const price = (value: string) => formatPrice(value, { assetType, currency });
  return `Point ${index + 1} of ${count}: ${bar.time.slice(0, 10)} · O ${price(bar.open)} · H ${price(bar.high)} · L ${price(bar.low)} · C ${price(bar.close)} ${currency} · Volume ${bar.volume === null ? "unavailable" : formatInteger(bar.volume)}`;
}

export interface FinancialChartProps {
  readonly chart: ChartDto;
  readonly assetType: AssetType;
  readonly range: ChartRange;
  readonly interval: ChartInterval;
  readonly active: ReadonlySet<ChartToggle>;
  readonly onRange: (range: ChartRange) => void;
  readonly onInterval: (interval: ChartInterval) => void;
  readonly onToggle: (toggle: ChartToggle) => void;
  readonly height?: number;
  readonly compact?: boolean;
}

export function FinancialChart({
  chart,
  assetType,
  range,
  interval,
  active,
  onRange,
  onInterval,
  onToggle,
  height = 480,
  compact = false,
}: FinancialChartProps) {
  const boundedHeight = Math.max(360, Math.min(520, height));
  const plotRef = useRef<HTMLDivElement>(null);
  const chartHostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ChartRuntime | null>(null);
  const barsRef = useRef(chart.bars);
  const currencyRef = useRef(chart.currency);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const points = useMemo(
    () => chart.bars.map((bar) => ({ time: bar.time, value: bar.close })),
    [chart.bars],
  );
  const indicators = useMemo(
    () => ({
      sma20: calculateSma(points, 20),
      sma50: calculateSma(points, 50),
      sma200: calculateSma(points, 200),
      ema20: calculateEma(points, 20),
      rsi14: calculateRsi(points, 14),
      macd: calculateMacd(points),
    }),
    [points],
  );

  const requestedIndex =
    selectedTime === null ? -1 : chart.bars.findIndex((bar) => bar.time === selectedTime);
  const selectedIndex = requestedIndex < 0 ? Math.max(0, chart.bars.length - 1) : requestedIndex;
  const selectedBar = chart.bars[selectedIndex];

  const insufficient = [
    active.has("sma20") && indicators.sma20.length === 0 ? "SMA 20" : null,
    active.has("sma50") && indicators.sma50.length === 0 ? "SMA 50" : null,
    active.has("sma200") && indicators.sma200.length === 0 ? "SMA 200" : null,
    active.has("ema20") && indicators.ema20.length === 0 ? "EMA 20" : null,
    active.has("rsi14") && indicators.rsi14.length === 0 ? "RSI 14" : null,
    active.has("macd") && indicators.macd.signal.length === 0 ? "MACD" : null,
  ].filter((label): label is string => label !== null);

  useEffect(() => {
    barsRef.current = chart.bars;
    currencyRef.current = chart.currency;
  }, [chart.bars, chart.currency]);

  useEffect(() => {
    const plot = plotRef.current;
    const host = chartHostRef.current;
    if (plot === null || host === null) return;

    const colors = chartColors();
    const api = createChart(host, {
      height: plot.clientHeight || 480,
      width: plot.clientWidth || 640,
      ...themeOptions(colors),
      handleScale: {
        mouseWheel: true,
        pinch: true,
        axisPressedMouseMove: true,
        axisDoubleClickReset: true,
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
    });
    const candles = api.addSeries(CandlestickSeries, {
      upColor: colors.positive,
      downColor: colors.negative,
      borderVisible: false,
      wickUpColor: colors.positive,
      wickDownColor: colors.negative,
    });
    const crosshairHandler = (parameter: MouseEventParams<Time>) => {
      const timestamp = typeof parameter.time === "number" ? parameter.time : null;
      const bar =
        timestamp === null
          ? undefined
          : barsRef.current.find((candidate) => chartTime(candidate.time) === timestamp);
      const point = parameter.point;
      if (bar === undefined || point === undefined) {
        setTooltip(null);
        return;
      }
      const width = plotRef.current?.clientWidth ?? 0;
      setTooltip({
        text: `${bar.time.slice(0, 10)} · O ${formatPrice(bar.open, { assetType, currency: currencyRef.current })} · H ${formatPrice(bar.high, { assetType, currency: currencyRef.current })} · L ${formatPrice(bar.low, { assetType, currency: currencyRef.current })} · C ${formatPrice(bar.close, { assetType, currency: currencyRef.current })} ${currencyRef.current} · ${bar.volume === null ? "Volume unavailable" : `Vol ${formatInteger(bar.volume)}`}`,
        left: Math.max(8, Math.min(point.x + 12, Math.max(8, width - 280))),
        top: Math.max(8, point.y + 12),
      });
    };
    api.subscribeCrosshairMove(crosshairHandler);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry === undefined) return;
      const width = entry.contentRect.width;
      const height = entry.contentRect.height;
      if (width > 0 && height > 0) api.resize(width, height);
    });
    resizeObserver.observe(plot);

    const runtime: ChartRuntime = {
      api,
      candles,
      lines: {},
      histograms: {},
      crosshairHandler,
      resizeObserver,
      macdPane: null,
      fittedDataKey: null,
    };
    runtimeRef.current = runtime;

    return () => {
      resizeObserver.disconnect();
      api.unsubscribeCrosshairMove(crosshairHandler);
      api.remove();
      if (runtimeRef.current === runtime) runtimeRef.current = null;
    };
  }, [assetType, chart.assetId]);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (runtime === null) return;
    const colors = chartColors();
    runtime.api.applyOptions(themeOptions(colors));
    runtime.candles.applyOptions({
      upColor: colors.positive,
      downColor: colors.negative,
      wickUpColor: colors.positive,
      wickDownColor: colors.negative,
    });
    runtime.candles.setData(
      chart.bars.map((bar) => ({
        time: chartTime(bar.time) as Time,
        open: Number(bar.open),
        high: Number(bar.high),
        low: Number(bar.low),
        close: Number(bar.close),
      })),
    );

    if (active.has("volume")) {
      const volume =
        runtime.histograms.volume ??
        runtime.api.addSeries(HistogramSeries, {
          priceFormat: { type: "volume" },
          priceScaleId: "",
          title: "Volume",
        });
      runtime.histograms.volume = volume;
      volume.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      volume.setData(
        chart.bars.flatMap((bar) =>
          bar.volume === null
            ? []
            : [
                {
                  time: chartTime(bar.time) as Time,
                  value: Number(bar.volume),
                  color: Number(bar.close) >= Number(bar.open) ? colors.positive : colors.negative,
                },
              ],
        ),
      );
    } else {
      removeHistogram(runtime, "volume");
    }

    syncLine(runtime, "sma20", active.has("sma20"), indicators.sma20, "SMA 20", "#1767d7");
    syncLine(runtime, "sma50", active.has("sma50"), indicators.sma50, "SMA 50", "#be6a00");
    syncLine(runtime, "sma200", active.has("sma200"), indicators.sma200, "SMA 200", "#7b3fc6");
    syncLine(runtime, "ema20", active.has("ema20"), indicators.ema20, "EMA 20", "#00879a");
    syncLine(runtime, "rsi14", active.has("rsi14"), indicators.rsi14, "RSI 14", "#7b3fc6", 1);

    const macdReady = active.has("macd") && indicators.macd.signal.length > 0;
    const macdPane = active.has("rsi14") && indicators.rsi14.length > 0 ? 2 : 1;
    if (!macdReady || (runtime.macdPane !== null && runtime.macdPane !== macdPane)) {
      removeLine(runtime, "macd");
      removeLine(runtime, "macdSignal");
      removeHistogram(runtime, "macdHistogram");
      runtime.macdPane = null;
    }
    if (macdReady) {
      syncLine(runtime, "macd", true, indicators.macd.macd, "MACD", "#1767d7", macdPane);
      syncLine(runtime, "macdSignal", true, indicators.macd.signal, "Signal", "#be6a00", macdPane);
      const histogram =
        runtime.histograms.macdHistogram ??
        runtime.api.addSeries(
          HistogramSeries,
          { priceLineVisible: false, lastValueVisible: false, title: "MACD histogram" },
          macdPane,
        );
      runtime.histograms.macdHistogram = histogram;
      histogram.setData(
        indicators.macd.histogram.map((point) => ({
          time: chartTime(point.time) as Time,
          value: Number(point.value),
          color: Number(point.value) >= 0 ? colors.positive : colors.negative,
        })),
      );
      runtime.macdPane = macdPane;
    }

    const dataKey = `${chart.assetId}:${range}:${interval}:${chart.bars.length}:${chart.bars[0]?.time ?? ""}:${chart.bars.at(-1)?.time ?? ""}`;
    if (runtime.fittedDataKey !== dataKey) {
      runtime.api.timeScale().fitContent();
      runtime.fittedDataKey = dataKey;
    }
    setTooltip(null);
  }, [active, chart, indicators, interval, range]);

  const zoom = (factor: number) => {
    const timeScale = runtimeRef.current?.api.timeScale();
    const visible = timeScale?.getVisibleLogicalRange();
    if (timeScale === undefined || visible === null || visible === undefined) return;
    const center = (visible.from + visible.to) / 2;
    const half = Math.max(1, ((visible.to - visible.from) * factor) / 2);
    timeScale.setVisibleLogicalRange({ from: center - half, to: center + half });
  };

  const pan = (position: number) =>
    runtimeRef.current?.api.timeScale().scrollToPosition(position, false);
  const reset = () => runtimeRef.current?.api.timeScale().fitContent();

  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    if (chart.bars.length === 0) return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? chart.bars.length - 1
          : event.key === "ArrowLeft"
            ? Math.max(0, selectedIndex - 1)
            : Math.min(chart.bars.length - 1, selectedIndex + 1);
    setSelectedTime(chart.bars[index]?.time ?? null);
  };

  return (
    <div>
      <ChartToolbar
        range={range}
        interval={interval}
        active={active}
        onRange={onRange}
        onInterval={onInterval}
        onToggle={onToggle}
        onZoomIn={() => zoom(0.8)}
        onZoomOut={() => zoom(1.25)}
        onPanLeft={() => pan(-5)}
        onPanRight={() => pan(5)}
        onReset={reset}
        compact={compact}
      />
      <div
        ref={plotRef}
        id="research-price-chart"
        role="img"
        aria-label={`Interactive candlestick chart with ${chart.bars.length} complete bars. Use Left and Right Arrow, Home, or End to inspect points.`}
        tabIndex={0}
        data-chart-ready="true"
        onKeyDown={navigate}
        style={{
          position: "relative",
          width: "100%",
          height: `${boundedHeight}px`,
          minHeight: "360px",
        }}
      >
        <div ref={chartHostRef} aria-hidden="true" style={{ width: "100%", height: "100%" }} />
        <div
          role="tooltip"
          hidden={tooltip === null}
          style={{
            position: "absolute",
            left: `${tooltip?.left ?? 8}px`,
            top: `${tooltip?.top ?? 8}px`,
            maxWidth: "280px",
            pointerEvents: "none",
            background: "var(--surface-raised)",
            border: "1px solid var(--border-strong)",
            color: "var(--text)",
            padding: "8px",
            zIndex: 2,
          }}
        >
          {tooltip?.text ?? ""}
        </div>
      </div>
      <div aria-label="Chart axes">
        <span role="note" aria-label="Price axis">
          Price axis in {chart.currency}
        </span>
        <span role="note" aria-label="Time axis">
          Time axis in {chart.exchangeTimezone}
        </span>
      </div>
      {selectedBar === undefined ? null : (
        <p role="status" aria-label="Latest chart point" aria-live="polite">
          {keyboardPointText(
            selectedBar,
            selectedIndex,
            chart.bars.length,
            chart.currency,
            assetType,
          )}
        </p>
      )}
      {insufficient.length === 0 ? null : (
        <p role="status">
          Insufficient history for {insufficient.join(", ")}; no indicator value was calculated.
        </p>
      )}
      <ChartValuesTable bars={chart.bars} currency={chart.currency} assetType={assetType} />
    </div>
  );
}
