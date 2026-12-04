import { useEffect, useRef, useState } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
} from "lightweight-charts";
import type {
  AutoscaleInfo,
  IChartApi,
  ISeriesApi,
  LogicalRange,
  Time,
} from "lightweight-charts";
import {
  aggregate,
  compact,
  fmt,
  levels,
  liquidityBook,
  profileLevels,
  volumeProfile,
  vwap,
  tpoProfile,
} from "./market";
import type { Candle, Instrument } from "./market";
import { useMarket } from "./store";
type Props = {
  candles: Candle[];
  instrument: Instrument;
  mode?: "normal" | "liquidity" | "profile" | "plan";
  opacity?: number;
  bubbleSize?: number;
  bubbles?: boolean;
  zones?: boolean;
  absorption?: boolean;
  entry?: number;
  stop?: number;
  target?: number;
  drawing?: boolean;
  onDraw?: () => void;
  resetKey?: number;
  anchor?: boolean;
  onPlan?: (price: number) => void;
  selectedLevel?: number;
  anchorTime?: number;
  tpo?: boolean;
  priceOnly?: boolean;
};
export default function Chart({
  candles,
  instrument,
  mode = "normal",
  opacity = 0.75,
  bubbleSize = 1,
  bubbles = true,
  zones = true,
  absorption = true,
  entry,
  stop,
  target,
  drawing,
  onDraw,
  resetKey = 0,
  anchor = false,
  onPlan,
  selectedLevel,
  anchorTime,
  tpo = false,
  priceOnly = false,
}: Props) {
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    api = useRef<IChartApi | null>(null),
    priceSeries = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const state = useMarket(),
    [hover, setHover] = useState<Candle | null>(null),
    [heatHover, setHeatHover] = useState<{
      x: number;
      y: number;
      price: number;
      quantity: number;
    } | null>(null);
  const { timeframe, gamma, walls, showVwap, crosshair } = state;
  const volume = state.volume && !priceOnly,
    cvd = state.cvd && !priceOnly;
  const manualView = useRef(false);
  useEffect(() => {
    const panel = host.current?.closest(".panel");
    panel?.classList.toggle("chart-fullscreen", state.chartFullscreen);
    return () => panel?.classList.remove("chart-fullscreen");
  }, [state.chartFullscreen]);
  const savedDrawings = useRef<
    { price: number; color: string; title: string }[]
  >([]);
  const drawingIdentity = useRef(`${instrument.symbol}-${resetKey}`);
  const savedRange = useRef<{ key: string; range: LogicalRange | null }>({
    key: "",
    range: null,
  });
  const data = aggregate(candles, timeframe);
  const latest = hover || data.at(-1)!;
  const total = candles.reduce((s, c) => s + c.volume, 0);
  useEffect(() => {
    if (!host.current) return;
    const identity = `${instrument.symbol}-${resetKey}`;
    if (drawingIdentity.current !== identity) {
      savedDrawings.current = [];
      drawingIdentity.current = identity;
    }
    const rangeKey = `${instrument.symbol}-${timeframe}-${candles[0].time}-${mode}-${resetKey}-${state.chartReset}`;
    if (savedRange.current.key !== rangeKey) manualView.current = false;
    const container = host.current;
    let active = true;
    const chart = createChart(container, {
      autoSize: false,
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: "#06111d" },
        textColor: "#91a5b8",
        fontSize: 12,
        fontFamily: "Inter, Segoe UI, sans-serif",
        panes: { separatorColor: "#203445", separatorHoverColor: "#00dce5" },
      },
      grid: {
        vertLines: { color: "#112536" },
        horzLines: { color: "#112536" },
      },
      rightPriceScale: { borderColor: "#203445", minimumWidth: 76 },
      timeScale: {
        borderColor: "#203445",
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 1,
        barSpacing: 9,
      },
      crosshair: {
        mode: crosshair ? CrosshairMode.Normal : CrosshairMode.Hidden,
      },
      localization: {
        priceFormatter: (p: number) =>
          fmt(p, instrument.tick < 0.1 ? 2 : instrument.tick < 1 ? 2 : 0),
      },
      handleScroll: true,
      handleScale: true,
    });
    const l = levels(instrument, data.at(-1)!.close, state.expiry),
      scale = instrument.base / 6051.25;
    api.current = chart;
    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#00d982",
      downColor: "#ff4055",
      borderVisible: false,
      wickUpColor: "#00d982",
      wickDownColor: "#ff4055",
      priceLineColor: "#00d982",
      priceFormat: {
        type: "price",
        precision: instrument.tick < 1 ? 2 : 0,
        minMove: instrument.tick,
      },
      autoscaleInfoProvider: (original: () => AutoscaleInfo | null) => {
        const info = original();
        if (!info?.priceRange) return info;
        const extra: number[] = [];
        if (instrument.options && mode !== "profile") {
          if (walls) extra.push(l.call + 4 * scale, l.put - 4 * scale);
          if (gamma) extra.push(l.flip);
        }
        if (mode === "plan")
          extra.push(
            ...[entry, stop, target].filter(
              (v): v is number =>
                v !== undefined && Number.isFinite(v) && v > 0,
            ),
          );
        if (selectedLevel !== undefined) extra.push(selectedLevel);
        return {
          ...info,
          priceRange: {
            minValue: Math.min(info.priceRange.minValue, ...extra),
            maxValue: Math.max(info.priceRange.maxValue, ...extra),
          },
        };
      },
    });
    series.priceScale().applyOptions({
      scaleMargins: { top: priceOnly ? 0.15 : 0.08, bottom: 0.08 },
    });
    priceSeries.current = series;
    series.setData(data.map((c) => ({ ...c, time: c.time as Time })));
    const annotations: { price: number; color: string; title: string }[] = [];
    const priceLine = (price: number, color: string, title: string) => {
      if (!Number.isFinite(price) || price <= 0) return null;
      annotations.push({ price, color, title });
      return series.createPriceLine({
        price,
        color,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible:
          Math.abs(price - data.at(-1)!.close) > instrument.tick * 0.6 &&
          !annotations
            .slice(0, -1)
            .some((a) => Math.abs(a.price - price) < instrument.tick * 0.6),
        title: "",
      });
    };
    if (mode === "profile") {
      const p = profileLevels(
        anchor
          ? candles.filter(
              (c) =>
                c.time >=
                (anchorTime ?? candles[Math.floor(candles.length / 2)].time),
            )
          : candles,
        instrument,
      );
      priceLine(p.vah, "#00dce5", "VAH");
      priceLine(p.poc, "#ffd84c", "POC");
      priceLine(p.val, "#00dce5", "VAL");
    } else if (instrument.options) {
      if (walls) {
        priceLine(l.call, "#8ce900", `Call Wall: ${fmt(l.call, 0)}`);
        priceLine(l.put, "#ff4055", `Put Wall: ${fmt(l.put, 0)}`);
      }
      if (gamma) priceLine(l.flip, "#00dce5", `Gamma Flip: ${fmt(l.flip, 0)}`);
    }
    if (showVwap) {
      const line = chart.addSeries(LineSeries, {
        color: "#dfbc67",
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      line.setData(
        data.map((c, i) => ({
          time: c.time as Time,
          value: vwap(data.slice(0, i + 1)),
        })),
      );
    }
    if (
      mode === "plan" &&
      entry !== undefined &&
      stop !== undefined &&
      target !== undefined
    ) {
      priceLine(entry, "#dbe6ed", "Entry");
      priceLine(stop, "#ff4055", "Stop");
      priceLine(target, "#00d982", "Target");
    }
    for (const drawing of savedDrawings.current)
      priceLine(drawing.price, drawing.color, drawing.title);
    if (selectedLevel !== undefined)
      priceLine(
        selectedLevel,
        "#bb9fff",
        `Selected Strike: ${fmt(selectedLevel, 0)}`,
      );
    if (volume) {
      const vol = chart.addSeries(
        HistogramSeries,
        {
          priceFormat: { type: "volume" },
          priceLineVisible: false,
          lastValueVisible: false,
        },
        1,
      );
      vol.setData(
        data.map((c) => ({
          time: c.time as Time,
          value: c.volume,
          color: c.close >= c.open ? "#009e74" : "#b72e42",
        })),
      );
      vol.priceScale().applyOptions({ scaleMargins: { top: 0.12, bottom: 0 } });
      chart.panes()[1].setHeight(72);
    }
    if (cvd) {
      const line = chart.addSeries(
        LineSeries,
        {
          color: "#00d982",
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: true,
          priceFormat: { type: "volume" },
        },
        volume ? 2 : 1,
      );
      line.setData(data.map((c) => ({ time: c.time as Time, value: c.cvd })));
      chart.panes()[volume ? 2 : 1].setHeight(72);
    }
    const fit = () =>
      chart.timeScale().setVisibleLogicalRange({
        from: -0.5,
        to: Math.max(1, data.length - 0.5) + 0.8,
      });
    if (
      manualView.current &&
      savedRange.current.key === rangeKey &&
      savedRange.current.range
    )
      chart.timeScale().setVisibleLogicalRange(savedRange.current.range);
    else fit();
    chart.subscribeCrosshairMove((p) => {
      const found = data.find((c) => c.time === p.time);
      setHover(found || null);
      if (mode === "liquidity" && p.point && found) {
        const price = series.coordinateToPrice(p.point.y);
        if (price !== null) {
          const min = Math.min(
              l.put - 10 * scale,
              ...candles.map((c) => c.low),
            ),
            max = Math.max(l.call + 10 * scale, ...candles.map((c) => c.high)),
            step =
              instrument.tick *
              Math.max(1, Math.ceil((max - min) / instrument.tick / 60));
          const row = liquidityBook(
            instrument,
            found.close,
            found.trades.at(-1)!.time,
            min,
            max,
            step,
          ).sort(
            (a, b) => Math.abs(a.price - price) - Math.abs(b.price - price),
          )[0];
          setHeatHover({
            x: p.point.x,
            y: p.point.y,
            price: row.price,
            quantity: row.bid + row.ask,
          });
        }
      } else setHeatHover(null);
    });
    const draw = () => {
      if (!active) return;
      const range = chart.timeScale().getVisibleLogicalRange();
      if (range) {
        container.dataset.visibleFrom = String(range.from);
        container.dataset.visibleTo = String(range.to);
      }
      const el = canvas.current;
      if (!el) return;
      const ctx = el.getContext("2d");
      if (!ctx) return;
      const width = container.clientWidth,
        height = container.clientHeight,
        dpr = window.devicePixelRatio || 1;
      el.width = width * dpr;
      el.height = height * dpr;
      el.style.width = `${width}px`;
      el.style.height = `${height}px`;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);
      const chartHeight = chart.panes()[0].getHeight();
      const plotWidth = width - 76;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 25, plotWidth, chartHeight - 25);
      ctx.clip();
      if (mode === "liquidity") {
        if (zones) {
          const min = Math.min(
              l.put - 10 * scale,
              ...candles.map((c) => c.low),
            ),
            max = Math.max(l.call + 10 * scale, ...candles.map((c) => c.high)),
            step =
              instrument.tick *
              Math.max(1, Math.ceil((max - min) / instrument.tick / 60));
          for (let i = 0; i < data.length; i++) {
            const c = data[i],
              x = chart.timeScale().timeToCoordinate(c.time as Time);
            if (x === null) continue;
            const next =
              data[i + 1] &&
              chart.timeScale().timeToCoordinate(data[i + 1].time as Time);
            const w = next !== null && next !== undefined ? next - x : 12;
            const snapshot = liquidityBook(
              instrument,
              c.close,
              c.trades.at(-1)!.time,
              min,
              max,
              step,
            );
            for (const row of snapshot) {
              const p = row.price,
                y = series.priceToCoordinate(p - step / 2);
              if (y === null) continue;
              const intensity = Math.min(
                1,
                (row.bid + row.ask) / ((2100 * step) / instrument.tick),
              );
              const yn = series.priceToCoordinate(p + step / 2);
              ctx.fillStyle =
                intensity > 0.72
                  ? `rgba(255,174,0,${opacity * intensity})`
                  : intensity > 0.42
                    ? `rgba(0,149,220,${opacity * intensity})`
                    : `rgba(12,55,140,${opacity * (0.14 + intensity)})`;
              ctx.fillRect(x - w / 2, y, w + 1, (yn ?? y - 7) - y - 1);
            }
          }
        }
        if (bubbles)
          for (const c of data) {
            const x = chart.timeScale().timeToCoordinate(c.time as Time),
              y = series.priceToCoordinate(c.close);
            if (x === null || y === null) continue;
            for (const [quantity, color, shift] of [
              [c.buy, "rgba(0,230,143,.56)", -2],
              [c.sell, "rgba(255,64,85,.52)", 2],
            ] as const) {
              ctx.beginPath();
              ctx.arc(
                x + shift,
                y,
                Math.min(13, 1 + Math.sqrt(quantity) / 22) * bubbleSize,
                0,
                Math.PI * 2,
              );
              ctx.fillStyle = color;
              ctx.fill();
            }
          }
        if (absorption) {
          for (const c of data.filter(
            (c) => Math.abs(c.delta) > c.volume * 0.36,
          )) {
            const x = chart.timeScale().timeToCoordinate(c.time as Time),
              y = series.priceToCoordinate(c.low);
            if (x === null || y === null) continue;
            ctx.strokeStyle = "#e6c669";
            ctx.strokeRect(x - 8, y - 4, 16, 8);
          }
        }
      }
      if (mode === "profile") {
        const profile = volumeProfile(
            anchor
              ? candles.filter(
                  (c) =>
                    c.time >=
                    (anchorTime ??
                      candles[Math.floor(candles.length / 2)].time),
                )
              : candles,
            instrument,
          ),
          max = Math.max(...profile.map((p) => p.volume));
        const step =
          instrument.tick *
          Math.max(
            1,
            Math.ceil(
              (Math.max(...candles.map((c) => c.high)) -
                Math.min(...candles.map((c) => c.low))) /
                instrument.tick /
                48,
            ),
          );
        for (const p of profile) {
          const y = series.priceToCoordinate(p.price),
            next = series.priceToCoordinate(p.price + step);
          if (y === null) continue;
          const w = (p.volume / max) * plotWidth * 0.19;
          ctx.fillStyle = "rgba(16,143,230,.28)";
          ctx.fillRect(
            plotWidth - w,
            y,
            w,
            Math.max(2, Math.abs((next ?? y + 5) - y) - 1),
          );
        }
        if (tpo)
          for (const row of tpoProfile(
            anchor
              ? candles.filter(
                  (c) =>
                    c.time >=
                    (anchorTime ??
                      candles[Math.floor(candles.length / 2)].time),
                )
              : candles,
            instrument,
          )) {
            const y = series.priceToCoordinate(row.price);
            if (y === null) continue;
            ctx.font = "10px monospace";
            ctx.fillStyle = "#7acbff";
            ctx.fillText(
              row.letters,
              plotWidth - Math.min(140, row.letters.length * 7) - 8,
              y - 2,
            );
          }
      }
      if (
        mode === "plan" &&
        entry !== undefined &&
        stop !== undefined &&
        target !== undefined
      ) {
        const x = plotWidth * 0.72,
          ey = series.priceToCoordinate(entry),
          sy = series.priceToCoordinate(stop),
          ty = series.priceToCoordinate(target);
        if (ey !== null && sy !== null && ty !== null) {
          ctx.fillStyle = "rgba(0,217,130,.16)";
          ctx.fillRect(x, Math.min(ey, ty), plotWidth - x, Math.abs(ey - ty));
          ctx.fillStyle = "rgba(255,64,85,.17)";
          ctx.fillRect(x, Math.min(ey, sy), plotWidth - x, Math.abs(ey - sy));
          ctx.fillStyle = "#e9f4fa";
          ctx.font = "12px Segoe UI";
          ctx.fillText(
            `R:R ${(Math.abs(target - entry) / Math.max(instrument.tick, Math.abs(entry - stop))).toFixed(2)}`,
            x + 14,
            (ey + ty) / 2,
          );
        }
      }
      const occupied: { x: number; y: number }[] = [];
      for (const a of annotations) {
        const y = series.priceToCoordinate(a.price);
        if (y === null || y < 35 || y > chartHeight - 10) continue;
        ctx.font = "600 12px Inter, Segoe UI, sans-serif";
        const text =
          mode === "profile" ? `${a.title}: ${fmt(a.price)}` : a.title;
        const boxWidth = ctx.measureText(text).width + 18;
        const x =
          mode === "plan" && ["Entry", "Stop", "Target"].includes(a.title)
            ? plotWidth * 0.73
            : 16;
        let labelY: number = y;
        while (
          occupied.some(
            (p) => Math.abs(p.x - x) < 10 && Math.abs(p.y - labelY) < 26,
          )
        )
          labelY += 26;
        labelY = Math.min(chartHeight - 15, labelY);
        occupied.push({ x, y: labelY });
        ctx.fillStyle = "#081b26";
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x, labelY - 12, boxWidth, 24, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = a.color;
        ctx.fillText(text, x + 9, labelY + 4);
      }
      ctx.restore();
    };
    chart.timeScale().subscribeVisibleLogicalRangeChange(draw);
    const observer = new ResizeObserver(() => {
      if (!active) return;
      chart.resize(container.clientWidth, container.clientHeight);
      if (!manualView.current) fit();
      requestAnimationFrame(draw);
    });
    observer.observe(container);
    const timer = window.setTimeout(draw, 100);
    document.fonts.ready.then(() => {
      if (active) draw();
    });
    const interact = () => {
      manualView.current = true;
      requestAnimationFrame(draw);
    };
    const drag = (e: PointerEvent) => {
      if (e.buttons) {
        manualView.current = true;
        requestAnimationFrame(draw);
      }
    };
    container.addEventListener("wheel", interact, { passive: true });
    container.addEventListener("pointermove", drag);
    const click = (p: { point?: { y: number } }) => {
      if (!p.point) return;
      const price = series.coordinateToPrice(p.point.y);
      if (price === null) return;
      if (drawing) {
        const annotation = {
          price,
          color: "#c5a6ff",
          title: `Drawing ${fmt(price)}`,
        };
        savedDrawings.current.push(annotation);
        priceLine(annotation.price, annotation.color, annotation.title);
        draw();
        onDraw?.();
      } else if (onPlan) onPlan(price);
    };
    chart.subscribeClick(click);
    return () => {
      active = false;
      savedRange.current = {
        key: rangeKey,
        range: chart.timeScale().getVisibleLogicalRange(),
      };
      clearTimeout(timer);
      observer.disconnect();
      container.removeEventListener("wheel", interact);
      container.removeEventListener("pointermove", drag);
      chart.remove();
      api.current = null;
    };
    // The chart owns its series; rebuild when data or a visible layer changes.
  }, [
    candles,
    instrument,
    timeframe,
    gamma,
    walls,
    showVwap,
    volume,
    cvd,
    crosshair,
    mode,
    opacity,
    bubbleSize,
    bubbles,
    zones,
    absorption,
    entry,
    stop,
    target,
    drawing,
    resetKey,
    anchor,
    selectedLevel,
    anchorTime,
    tpo,
    state.expiry,
    state.chartReset,
  ]);
  return (
    <div className={`chart-container ${mode}`}>
      <div className="ohlc">
        <b>
          {instrument.symbol} ·{" "}
          {timeframe < 60
            ? `${timeframe}m`
            : timeframe === 1440
              ? "D"
              : `${timeframe / 60}h`}
        </b>
        <span>
          O <i>{fmt(latest.open)}</i>
        </span>
        <span>
          H <i>{fmt(latest.high)}</i>
        </span>
        <span>
          L <i>{fmt(latest.low)}</i>
        </span>
        <span>
          C <i>{fmt(latest.close)}</i>
        </span>
        <span className="positive">{compact(total)} VOL</span>
      </div>
      <div
        className="chart-host"
        ref={host}
        role="img"
        aria-label={`${instrument.symbol} interactive candlestick chart`}
      />
      <canvas className="chart-overlay" ref={canvas} />
      {heatHover && (
        <div
          className="heat-tooltip"
          style={{
            left: Math.min(
              heatHover.x + 14,
              (host.current?.clientWidth || 500) - 220,
            ),
            top: Math.max(35, heatHover.y - 55),
          }}
        >
          <b>{fmt(heatHover.price)}</b>
          <span>
            Resting volume <strong>{compact(heatHover.quantity)}</strong>
          </span>
          <small>
            {timeLabelForTooltip(hover?.time)} UTC · simulated snapshot
          </small>
        </div>
      )}
      {volume && (
        <div
          className="pane-label volume-label"
          style={{ bottom: cvd ? 116 : 44 }}
        >
          Volume <strong>{compact(data.at(-1)!.volume)}</strong>
        </div>
      )}
      {cvd && (
        <div className="pane-label cvd-label">
          Cumulative Delta <strong>{compact(latest.cvd)}</strong>
        </div>
      )}
      <span className="chart-watermark">
        MARKET FUSION <small>SIMULATED</small>
      </span>
    </div>
  );
}
function timeLabelForTooltip(time: number | undefined) {
  return time ? new Date(time * 1000).toISOString().slice(11, 16) : "";
}
