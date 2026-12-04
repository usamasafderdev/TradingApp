import { useState } from "react";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import {
  aggregate,
  compact,
  fmt,
  footprint,
  roundTick,
  timeLabel,
} from "./market";
import type { Candle, Instrument } from "./market";
import { useMarket } from "./store";
import { Metric, Panel, Select, Sparkline, Toggle } from "./ui";
export default function FootprintWorkspace({
  instrument,
  candles,
}: {
  instrument: Instrument;
  candles: Candle[];
}) {
  const s = useMarket(),
    [mode, setMode] = useState("Footprint"),
    [display, setDisplay] = useState("Bid × Ask"),
    [imbalances, setImbalances] = useState(true),
    [absorption, setAbsorption] = useState(true),
    [zeros, setZeros] = useState(false),
    [threshold, setThreshold] = useState(3),
    [minimum, setMinimum] = useState(0),
    [offset, setOffset] = useState(0),
    [count, setCount] = useState(7),
    [resolution, setResolution] = useState(0),
    [selected, setSelected] = useState("");
  const data = aggregate(candles, s.timeframe),
    end = Math.max(1, data.length - offset),
    visible = data.slice(Math.max(0, end - count), end),
    high = Math.max(...visible.map((c) => c.high)),
    low = Math.min(...visible.map((c) => c.low));
  const step = resolution
    ? instrument.tick * resolution
    : instrument.tick *
      Math.max(1, Math.ceil((high - low) / instrument.tick / 14));
  const top = roundTick(high, step),
    bottom = roundTick(low, step),
    prices = Array.from(
      { length: Math.round((top - bottom) / step) + 1 },
      (_, i) => roundTick(top - i * step, instrument.tick),
    );
  const rows = visible.map((c) => footprint(c, instrument, step)),
    buy = candles.reduce((sum, c) => sum + c.buy, 0),
    sell = candles.reduce((sum, c) => sum + c.sell, 0),
    maxDelta = Math.max(1, ...visible.map((c) => Math.abs(c.delta)));
  return (
    <div className="workspace-two-col">
      <Panel className="footprint-panel">
        <div className="chart-toolbar">
          <div className="segmented">
            {["Footprint", "Cluster", "Delta", "T&S"].map((t) => (
              <button
                key={t}
                className={mode === t ? "active" : ""}
                onClick={() => setMode(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <Select
            label="Footprint timeframe"
            value={s.timeframe}
            onChange={(v) => {
              s.set({ timeframe: Number(v) });
              setOffset(0);
            }}
          >
            {[1, 3, 5, 15, 30, 60, 240, 1440].map((v) => (
              <option value={v} key={v}>
                {v < 60 ? `${v}m` : v === 1440 ? "D" : `${v / 60}h`}
              </option>
            ))}
          </Select>
          <Select
            label="Footprint display"
            value={display}
            onChange={setDisplay}
          >
            <option>Bid × Ask</option>
            <option>Volume</option>
            <option>Delta</option>
          </Select>
          <div className="toolbar-right">
            <Toggle
              label="Imbalance"
              checked={imbalances}
              onChange={() => setImbalances(!imbalances)}
            />
            <Toggle
              label="Absorption"
              checked={absorption}
              onChange={() => setAbsorption(!absorption)}
            />
            <Toggle
              label="Zeros"
              checked={zeros}
              onChange={() => setZeros(!zeros)}
            />
          </div>
        </div>
        {mode === "T&S" ? (
          <div className="footprint-tape">
            <table>
              <thead>
                <tr>
                  <th>Time UTC</th>
                  <th>Price</th>
                  <th>Volume</th>
                  <th>Aggressor</th>
                </tr>
              </thead>
              <tbody>
                {candles
                  .flatMap((c) => c.trades)
                  .slice(-60)
                  .reverse()
                  .map((t) => (
                    <tr key={t.time}>
                      <td>
                        {new Date(t.time * 1000).toISOString().slice(11, 19)}
                      </td>
                      <td
                        className={t.side === "buy" ? "positive" : "negative"}
                      >
                        {fmt(t.price)}
                      </td>
                      <td>{t.size}</td>
                      <td>{t.side}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <div className="footprint-context">
              <b>
                {instrument.symbol} · {s.timeframe}m
              </b>
              <span>
                {Math.round(step / instrument.tick)} tick
                {step > instrument.tick ? "s" : ""} / row · {fmt(step)} price
                increment
              </span>
              <span>
                Bid executions <i /> Ask executions
              </span>
            </div>
            <div
              className="footprint-matrix-scroll"
              onWheel={(e) => {
                if (e.ctrlKey) {
                  e.preventDefault();
                  setCount(
                    Math.max(4, Math.min(12, count + (e.deltaY > 0 ? 1 : -1))),
                  );
                }
              }}
            >
              <div
                className="footprint-matrix"
                style={{
                  gridTemplateColumns: `74px repeat(${visible.length}, minmax(92px,1fr))`,
                  minHeight: `${prices.length * 22 + 60}px`,
                }}
              >
                <div className="footprint-price-axis">
                  <div className="footprint-column-head">Price</div>
                  <div
                    className="footprint-price-rows"
                    style={{ gridTemplateRows: `repeat(${prices.length},1fr)` }}
                  >
                    {prices.map((price) => (
                      <div key={price}>
                        {fmt(price, instrument.tick >= 1 ? 0 : 2)}
                      </div>
                    ))}
                  </div>
                </div>
                {visible.map((c, index) => {
                  const values = rows[index],
                    max = Math.max(1, ...values.map((r) => r.bid + r.ask)),
                    map = new Map(values.map((r) => [r.price, r]));
                  const flags = prices.map((price) => {
                    const r = map.get(price),
                      above = map.get(roundTick(price + step, instrument.tick)),
                      below = map.get(roundTick(price - step, instrument.tick));
                    return {
                      buy:
                        !!r &&
                        r.ask >= threshold * Math.max(1, below?.bid || r.bid) &&
                        r.ask >= minimum,
                      sell:
                        !!r &&
                        r.bid >= threshold * Math.max(1, above?.ask || r.ask) &&
                        r.bid >= minimum,
                    };
                  });
                  return (
                    <div className="footprint-price-column" key={c.time}>
                      <div className="footprint-column-head">
                        <b>{timeLabel(c.time)}</b>
                        <span>
                          Bid <i>×</i> Ask
                        </span>
                      </div>
                      <div
                        className="footprint-price-rows"
                        style={{
                          gridTemplateRows: `repeat(${prices.length},1fr)`,
                        }}
                      >
                        <div
                          className={`footprint-wick ${c.close >= c.open ? "up" : "down"}`}
                          style={{
                            top: `${((top - roundTick(c.high, step)) / step / prices.length) * 100}%`,
                            height: `${(Math.max(1, (roundTick(c.high, step) - roundTick(c.low, step)) / step + 1) / prices.length) * 100}%`,
                          }}
                        />
                        <div
                          className={`footprint-body ${c.close >= c.open ? "up" : "down"}`}
                          style={{
                            top: `${((top - roundTick(Math.max(c.open, c.close), step)) / step / prices.length) * 100}%`,
                            height: `${(Math.max(1, (roundTick(Math.max(c.open, c.close), step) - roundTick(Math.min(c.open, c.close), step)) / step + 1) / prices.length) * 100}%`,
                          }}
                        />
                        {prices.map((price, ri) => {
                          const row = map.get(price),
                            bid = row?.bid || 0,
                            ask = row?.ask || 0,
                            total = bid + ask,
                            delta = ask - bid,
                            flag = flags[ri];
                          const stacked = [-2, -1, 0].some((start) =>
                            [start, start + 1, start + 2].every(
                              (offset) =>
                                flags[ri + offset] &&
                                (flag.buy
                                  ? flags[ri + offset].buy
                                  : flag.sell && flags[ri + offset].sell),
                            ),
                          );
                          const absorb =
                            absorption &&
                            (flag.buy || flag.sell) &&
                            Math.abs(c.close - c.open) < (c.high - c.low) * 0.3;
                          const exhaustion =
                            absorption &&
                            total > 0 &&
                            total < max * 0.2 &&
                            (price === values[0]?.price ||
                              price === values.at(-1)?.price);
                          return (
                            <div className="footprint-price-slot" key={price}>
                              {total >= minimum && (total > 0 || zeros) && (
                                <button
                                  className={`footprint-cell ${imbalances && flag.buy ? "buy-imbalance" : ""} ${imbalances && flag.sell ? "sell-imbalance" : ""} ${imbalances && stacked ? "stacked-imbalance" : ""} ${absorb ? "absorbed" : ""} ${exhaustion ? "exhausted" : ""}`}
                                  style={
                                    mode === "Cluster"
                                      ? {
                                          background: `rgba(${delta >= 0 ? "0,217,130" : "255,64,85"},${0.06 + (total / max) * 0.35})`,
                                        }
                                      : undefined
                                  }
                                  title={`${fmt(price)} · Bid ${bid} · Ask ${ask} · Delta ${delta}${stacked ? " · Stacked imbalance" : ""}${absorb ? " · Absorption candidate" : ""}${exhaustion ? " · Exhaustion candidate" : ""}`}
                                  onClick={() =>
                                    setSelected(
                                      `${timeLabel(c.time)} · ${fmt(price)} · Bid ${bid} × Ask ${ask} · Δ ${delta}`,
                                    )
                                  }
                                >
                                  {mode === "Delta" || display === "Delta" ? (
                                    <strong
                                      className={
                                        delta >= 0 ? "positive" : "negative"
                                      }
                                    >
                                      {delta > 0 ? "+" : ""}
                                      {delta}
                                    </strong>
                                  ) : display === "Volume" ? (
                                    fmt(total, 0)
                                  ) : (
                                    <>
                                      <span>{bid || (zeros ? "0" : "—")}</span>
                                      <i>×</i>
                                      <span>{ask || (zeros ? "0" : "—")}</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="footprint-navigation">
              <button
                disabled={end <= count}
                onClick={() =>
                  setOffset(
                    Math.min(Math.max(0, data.length - count), offset + count),
                  )
                }
              >
                <ChevronsLeft size={15} />
                Earlier
              </button>
              <span>
                {selected ||
                  "Select a price cell to inspect executions · Scroll vertically for tick detail"}
              </span>
              <button
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - count))}
              >
                Later
                <ChevronsRight size={15} />
              </button>
            </div>
            <div className="delta-pane">
              <b>Delta per candle</b>
              <div className="delta-bars">
                {visible.map((c) => (
                  <div
                    key={c.time}
                    className={c.delta >= 0 ? "positive-bg" : "negative-bg"}
                    style={{
                      height: `${(Math.abs(c.delta) / maxDelta) * 90}%`,
                    }}
                    title={`${timeLabel(c.time)} · ${c.delta}`}
                  />
                ))}
              </div>
            </div>
            <div className="footprint-cvd">
              <b>
                Cumulative Delta{" "}
                <strong
                  className={candles.at(-1)!.cvd >= 0 ? "positive" : "negative"}
                >
                  {compact(candles.at(-1)!.cvd)}
                </strong>
              </b>
              <Sparkline values={candles.map((c) => c.cvd)} />
            </div>
          </>
        )}
      </Panel>
      <aside className="analytics-sidebar">
        <Panel title="Order Flow Stats">
          <Metric label="Total Volume" value={compact(buy + sell)} />
          <Metric label="Buy Volume" value={compact(buy)} tone="positive" />
          <Metric label="Sell Volume" value={compact(sell)} tone="negative" />
          <Metric
            label="Delta"
            value={compact(buy - sell)}
            tone={buy >= sell ? "positive" : "negative"}
          />
          <Metric
            label="Delta %"
            value={`${(((buy - sell) / (buy + sell)) * 100).toFixed(2)}%`}
          />
          <Metric
            label="Buy / Sell Ratio"
            value={`${(buy / Math.max(1, sell)).toFixed(2)} : 1`}
          />
          <Metric
            label="Trades"
            value={fmt(
              candles.reduce((sum, c) => sum + c.trades.length, 0),
              0,
            )}
          />
        </Panel>
        <Panel title="Footprint Settings">
          <label className="stacked-field">
            Price resolution
            <Select
              label="Footprint price resolution"
              value={resolution}
              onChange={(v) => setResolution(Number(v))}
            >
              <option value="0">Auto · fit price range</option>
              <option value="1">1 tick · exact executions</option>
              <option value="2">2 ticks per row</option>
              <option value="4">4 ticks per row</option>
            </Select>
          </label>
          <label className="stacked-field">
            Imbalance threshold
            <Select
              label="Imbalance threshold"
              value={threshold}
              onChange={(v) => setThreshold(Number(v))}
            >
              <option value="2">200% · 2:1</option>
              <option value="3">300% · 3:1</option>
              <option value="4">400% · 4:1</option>
            </Select>
          </label>
          <label className="stacked-field">
            Minimum level volume
            <input
              aria-label="Minimum volume"
              type="number"
              min="0"
              step="100"
              value={minimum}
              onChange={(e) => setMinimum(Math.max(0, Number(e.target.value)))}
            />
          </label>
          <label className="stacked-field">
            Visible candles
            <input
              type="range"
              aria-label="Visible footprint candles"
              min="4"
              max="12"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </label>
        </Panel>
        <Panel title="Cluster Legend">
          <div className="legend-item">
            <span className="legend-box positive-bg" />
            Buy imbalance
          </div>
          <div className="legend-item">
            <span className="legend-box negative-bg" />
            Sell imbalance
          </div>
          <div className="legend-item">
            <span className="legend-box gold-border" />
            Absorption candidate
          </div>
          <div className="legend-item">
            <span className="legend-box exhaustion-key" />
            Exhaustion candidate
          </div>
          <p className="help-text">
            Three consecutive directional imbalances form a stack. Every number
            reconciles to the shared trade tape.
          </p>
        </Panel>
      </aside>
    </div>
  );
}
