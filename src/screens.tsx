import FootprintWorkspace from "./FootprintWorkspace";
import { ResizeHandle } from "./controls";
import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronFirst,
  ChevronLast,
  ChevronsLeft,
  ChevronsRight,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  TrendingUp,
  Waves,
} from "lucide-react";
import Chart from "./Chart";
import { useMarket } from "./store";
import {
  book,
  compact,
  fmt,
  levels,
  optionsChain,
  profileLevels,
  risk,
  roundTick,
  timeLabel,
  vwap,
  liquidityBook,
} from "./market";
import type { Candle, Instrument } from "./market";
import {
  ChartToolbar,
  InfoTip,
  Metric,
  OrderPanel,
  Panel,
  Select,
  Sparkline,
  Timeframes,
  Toggle,
  FullscreenButton,
} from "./ui";
export type ScreenProps = { instrument: Instrument; candles: Candle[] };
export function Terminal({ instrument, candles }: ScreenProps) {
  const layout = useMarket((s) => s.layout);
  const [drawing, setDrawing] = useState(false),
    [reset, setReset] = useState(0);
  return (
    <div className="terminal-body">
      <div className="terminal-center">
        <Panel className="main-chart-panel">
          <ChartToolbar
            drawing={drawing}
            setDrawing={setDrawing}
            onReset={() => setReset(reset + 1)}
          />
          <Chart
            candles={candles}
            instrument={instrument}
            drawing={drawing}
            onDraw={() => setDrawing(false)}
            resetKey={reset}
          />
        </Panel>
        {layout.overview && (
          <MarketOverview instrument={instrument} candles={candles} />
        )}
      </div>
      {layout.trading && (
        <>
          <ResizeHandle field="sideWidth" />
          <OrderPanel
            instrument={instrument}
            candles={candles}
            key={instrument.symbol}
          />
        </>
      )}
    </div>
  );
}
function MarketOverview({ instrument, candles }: ScreenProps) {
  const [tab, setTab] = useState("Market Overview"),
    l = levels(instrument, candles.at(-1)!.close, useMarket.getState().expiry),
    price = candles.at(-1)!.close,
    total = candles.reduce((s, c) => s + c.volume, 0),
    buy = candles.reduce((s, c) => s + c.buy, 0),
    net = optionsChain(instrument, price, useMarket.getState().expiry).reduce(
      (s, c) => s + c.gex,
      0,
    );
  return (
    <Panel className="overview">
      <div className="tab-row">
        {[
          "Market Overview",
          "Levels & Zones",
          "Options Summary",
          "Intraday Stats",
          "News & Events",
        ].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "News & Events" ? (
        <div className="news-grid">
          <div>
            <span className="badge">SAMPLE CALENDAR</span>
            <h3>US Core PCE Price Index</h3>
            <p>13:30 UTC · High impact · Forecast 0.3%</p>
          </div>
          <div>
            <h3>University of Michigan Sentiment</h3>
            <p>15:00 UTC · Medium impact · Forecast 71.5</p>
          </div>
          <div>
            <h3>Simulation notice</h3>
            <p>
              Calendar entries illustrate the workflow; they are not live
              events.
            </p>
          </div>
        </div>
      ) : tab !== "Market Overview" ? (
        <OverviewDetails tab={tab} instrument={instrument} candles={candles} />
      ) : (
        <div className="overview-cards">
          <Panel title={`${instrument.symbol} Market`}>
            <div
              className={`market-price ${price >= candles[0].open ? "positive" : "negative"}`}
            >
              {fmt(price)}
            </div>
            <small
              className={price >= candles[0].open ? "positive" : "negative"}
            >
              {price >= candles[0].open ? "+" : ""}
              {fmt(price - candles[0].open)} (
              {price >= candles[0].open ? "+" : ""}
              {((price / candles[0].open - 1) * 100).toFixed(2)}%)
            </small>
            <Sparkline
              filled
              values={candles.filter((_, i) => i % 3 === 0).map((c) => c.close)}
            />
          </Panel>
          <Panel title="Key Levels (Options / Gamma)">
            <Metric
              label="Call Wall"
              value={instrument.options ? fmt(l.call) : "Unavailable"}
              tone="lime"
            />
            <Metric
              label="Gamma Flip"
              value={instrument.options ? fmt(l.flip) : "Unavailable"}
              tone="cyan"
            />
            <Metric
              label="Put Wall"
              value={instrument.options ? fmt(l.put) : "Unavailable"}
              tone="negative"
            />
          </Panel>
          <Panel title="Market Metrics">
            <Metric
              label="Model Net Gamma"
              value={instrument.options ? compact(net) : "Unavailable"}
              tone={net >= 0 ? "positive" : "negative"}
            />
            <Metric
              label="Buy / Sell Volume"
              value={(buy / Math.max(1, total - buy)).toFixed(2)}
            />
            <Metric label="Total Volume" value={compact(total)} />
            <Metric
              label="Net Delta"
              value={compact(candles.at(-1)!.cvd)}
              tone="positive"
            />
          </Panel>
          <Panel title="Intraday Range">
            <div className="range-track">
              <span />
            </div>
            <div className="range-labels">
              <span>L {fmt(Math.min(...candles.map((c) => c.low)))}</span>
              <span>H {fmt(Math.max(...candles.map((c) => c.high)))}</span>
            </div>
            <Metric
              label="ATR (14)"
              value={fmt(
                candles.slice(-14).reduce((s, c) => s + c.high - c.low, 0) /
                  Math.min(14, candles.length),
              )}
            />
            <Metric label="VWAP" value={fmt(vwap(candles))} />
          </Panel>
          <Panel title="Session Bias">
            <div
              className={`bias ${price >= (instrument.options ? l.flip : vwap(candles)) ? "positive" : "negative"}`}
            >
              <TrendingUp size={27} />
              {price >= (instrument.options ? l.flip : vwap(candles))
                ? "Bullish"
                : "Bearish"}
            </div>
            <p>
              {price >= (instrument.options ? l.flip : vwap(candles))
                ? "Above"
                : "Below"}{" "}
              {instrument.options ? "gamma flip" : "session VWAP"}.
              <br />
              Illustrative market condition.
            </p>
          </Panel>
        </div>
      )}
    </Panel>
  );
}
function OverviewDetails({
  tab,
  instrument,
  candles,
}: ScreenProps & { tab: string }) {
  const s = useMarket(),
    price = candles.at(-1)!.close,
    l = levels(instrument, price, s.expiry),
    p = profileLevels(candles, instrument),
    chain = optionsChain(instrument, price, s.expiry),
    total = candles.reduce((sum, c) => sum + c.volume, 0),
    buy = candles.reduce((sum, c) => sum + c.buy, 0),
    swing = candles.slice(-30);
  const cards =
    tab === "Levels & Zones"
      ? [
          {
            title: "Options Levels",
            rows: [
              ["Call Wall", instrument.options ? fmt(l.call) : "Unavailable"],
              ["Gamma Flip", instrument.options ? fmt(l.flip) : "Unavailable"],
              ["Put Wall", instrument.options ? fmt(l.put) : "Unavailable"],
            ],
          },
          {
            title: "Volume Value Area",
            rows: [
              ["VAH", fmt(p.vah)],
              ["POC", fmt(p.poc)],
              ["VAL", fmt(p.val)],
            ],
          },
          {
            title: "Swing Levels · Last 30m",
            rows: [
              ["Swing High", fmt(Math.max(...swing.map((c) => c.high)))],
              ["Swing Low", fmt(Math.min(...swing.map((c) => c.low)))],
              ["VWAP", fmt(vwap(candles))],
            ],
          },
          {
            title: "Distance from Spot",
            rows: [
              [
                "Call Wall",
                instrument.options
                  ? fmt(l.call - price) + " pts"
                  : "Unavailable",
              ],
              [
                "Gamma Flip",
                instrument.options
                  ? fmt(l.flip - price) + " pts"
                  : "Unavailable",
              ],
              [
                "Put Wall",
                instrument.options
                  ? fmt(l.put - price) + " pts"
                  : "Unavailable",
              ],
            ],
          },
          {
            title: "Auction Context",
            rows: [
              ["Spot", fmt(price)],
              ["Above POC", price >= p.poc ? "Yes" : "No"],
              ["In Value", price >= p.val && price <= p.vah ? "Yes" : "No"],
            ],
          },
        ]
      : tab === "Options Summary"
        ? [
            {
              title: "Model Exposure",
              rows: [
                [
                  "Net GEX",
                  chain.length
                    ? compact(chain.reduce((sum, r) => sum + r.gex, 0))
                    : "Unavailable",
                ],
                ["Expiration", `${[7, 14, 35][s.expiry]} days`],
                ["Strikes", chain.length || "Unavailable"],
              ],
            },
            {
              title: "Open Interest",
              rows: [
                [
                  "Call OI",
                  chain.length
                    ? compact(chain.reduce((sum, r) => sum + r.coi, 0))
                    : "Unavailable",
                ],
                [
                  "Put OI",
                  chain.length
                    ? compact(chain.reduce((sum, r) => sum + r.poi, 0))
                    : "Unavailable",
                ],
                [
                  "Put / Call",
                  chain.length
                    ? (
                        chain.reduce((sum, r) => sum + r.poi, 0) /
                        chain.reduce((sum, r) => sum + r.coi, 0)
                      ).toFixed(2)
                    : "Unavailable",
                ],
              ],
            },
            {
              title: "Model Greeks · Mid Strike",
              rows: [
                ["Delta", chain[6]?.delta.toFixed(3) || "Unavailable"],
                ["Gamma", chain[6]?.gamma.toFixed(4) || "Unavailable"],
                [
                  "IV",
                  chain.length ? chain[6].iv.toFixed(1) + "%" : "Unavailable",
                ],
              ],
            },
            {
              title: "Option Quotes · Mid Strike",
              rows: [
                ["Strike", chain.length ? fmt(chain[6].strike) : "Unavailable"],
                [
                  "Call Ask",
                  chain.length ? fmt(chain[6].call + 0.25) : "Unavailable",
                ],
                [
                  "Put Ask",
                  chain.length ? fmt(chain[6].put + 0.25) : "Unavailable",
                ],
              ],
            },
            {
              title: "Model Notice",
              rows: [
                ["Source", "Local synthetic"],
                ["OI", "Seeded model"],
                ["Signals", "Illustrative"],
              ],
            },
          ]
        : [
            {
              title: "Executed Volume",
              rows: [
                ["Total", compact(total)],
                ["Buy", compact(buy)],
                ["Sell", compact(total - buy)],
              ],
            },
            {
              title: "Order Flow",
              rows: [
                ["Net Delta", compact(candles.at(-1)!.cvd)],
                ["Buy Share", ((buy / total) * 100).toFixed(1) + "%"],
                [
                  "Trades",
                  fmt(
                    candles.reduce((sum, c) => sum + c.trades.length, 0),
                    0,
                  ),
                ],
              ],
            },
            {
              title: "Price Statistics",
              rows: [
                ["Open", fmt(candles[0].open)],
                ["High", fmt(Math.max(...candles.map((c) => c.high)))],
                ["Low", fmt(Math.min(...candles.map((c) => c.low)))],
              ],
            },
            {
              title: "Session State",
              rows: [
                ["Minutes", candles.length],
                ["Last Candle Vol", fmt(candles.at(-1)!.volume, 0)],
                ["VWAP", fmt(vwap(candles))],
              ],
            },
            {
              title: "Auction Position",
              rows: [
                ["Current Price", fmt(price)],
                ["POC", fmt(p.poc)],
                ["From VWAP", fmt(price - vwap(candles)) + " pts"],
              ],
            },
          ];
  return (
    <div className="overview-cards">
      {cards.map((card) => (
        <Panel key={card.title} title={card.title}>
          {card.rows.map(([label, value]) => (
            <Metric key={label} label={String(label)} value={value} />
          ))}
        </Panel>
      ))}
    </div>
  );
}
export function GammaOptions({ instrument, candles }: ScreenProps) {
  const { expiry } = useMarket();
  const setExpiry = (expiry: number) => useMarket.getState().set({ expiry });
  const [filter, setFilter] = useState("All"),
    [selected, setSelected] = useState<number | null>(null);
  const price = candles.at(-1)!.close,
    chain = optionsChain(instrument, price, expiry),
    l = levels(instrument, candles.at(-1)!.close, useMarket.getState().expiry),
    max = Math.max(...chain.map((c) => Math.abs(c.gex))),
    net = chain.reduce((s, c) => s + c.gex, 0),
    flow = candles.slice(-8).reverse(),
    [view, setView] = useState("Open Interest");
  if (!instrument.options)
    return (
      <div className="unavailable panel">
        <Layers size={40} />
        <h2>Options analytics unavailable for {instrument.symbol}</h2>
        <p>
          Select ES, NQ, RTY, MES, MNQ, GC, CL, or SPX to explore the
          demonstration model.
        </p>
      </div>
    );
  return (
    <div className="analytics-screen">
      <div className="screen-toolbar">
        <div className="workspace-title">
          <Layers size={17} /> Options workspace{" "}
          <span className="badge">DEMONSTRATION MODEL</span>
        </div>
        <label>
          Expiry{" "}
          <Select
            label="Options expiration"
            value={expiry}
            onChange={(v) => {
              setExpiry(Number(v));
              setSelected(null);
            }}
          >
            <option value="0">Mar 23, 2026 · 7D</option>
            <option value="1">Mar 30, 2026 · 14D</option>
            <option value="2">Apr 20, 2026 · 35D</option>
          </Select>
        </label>
        <div className="segmented">
          {["All", "Calls", "Puts"].map((v) => (
            <button
              key={v}
              className={filter === v ? "active" : ""}
              onClick={() => setFilter(v)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="gamma-layout">
        <div className="gamma-summary">
          <Panel title="Gamma Overview">
            <div className="big-metric">
              <span>Net Gamma</span>
              <strong className={net >= 0 ? "positive" : "negative"}>
                {compact(net)}
              </strong>
            </div>
            <Metric label="Gamma Flip" value={fmt(l.flip)} />
            <Metric label="Call Wall" value={fmt(l.call)} />
            <Metric label="Put Wall" value={fmt(l.put)} />
          </Panel>
          <Panel title="Key Metrics">
            <Metric label="IV (ATM)" value={`${chain[6].iv.toFixed(1)}%`} />
            <Metric label="IV Rank (sample)" value="42%" />
            <Metric
              label="Put / Call OI"
              value={(
                chain.reduce((s, c) => s + c.poi, 0) /
                chain.reduce((s, c) => s + c.coi, 0)
              ).toFixed(2)}
            />
            <Metric
              label="Total Contracts"
              value={compact(chain.reduce((s, c) => s + c.coi + c.poi, 0))}
            />
            <Metric label="Expiry" value={`${[7, 14, 35][expiry]} days`} />
          </Panel>
          <Panel title="Reaction Zones">
            <div className="zone positive">
              <span>RESISTANCE</span>
              <b>{fmt(l.call)}</b>
              <small>Call concentration</small>
            </div>
            <div className="zone cyan">
              <span>TRANSITION</span>
              <b>{fmt(l.flip)}</b>
              <small>Gamma regime boundary</small>
            </div>
            <div className="zone negative">
              <span>SUPPORT</span>
              <b>{fmt(l.put)}</b>
              <small>Put concentration</small>
            </div>
          </Panel>
          <p className="method-note">
            <InfoTip text="Illustrative Black-Scholes-shaped gamma and seeded open interest. Not proprietary analytics." />{" "}
            Local synthetic options. GEX = (call OI − put OI) × gamma ×
            multiplier × spot² × 0.01. IV rank is a sample fixture.
          </p>
        </div>
        <div className="gamma-chart-stack">
          <Panel
            title={
              <>
                Gamma Exposure (GEX){" "}
                <InfoTip text="Hover or select a strike to inspect modeled exposure." />
              </>
            }
            action={
              <span className="muted">
                {instrument.symbol} · {chain.length} strikes
              </span>
            }
          >
            <div className="gex-chart">
              <div className="gex-header">
                <span>Strike</span>
                <span>GEX (model)</span>
                <span>Negative ← → Positive</span>
              </div>
              {chain.map((c) => (
                <button
                  key={c.strike}
                  className={`gex-row ${selected === c.strike ? "selected" : ""}`}
                  title={`${fmt(c.strike)} · ${compact(c.gex)}`}
                  onClick={() => setSelected(c.strike)}
                >
                  <span>{fmt(c.strike, 0)}</span>
                  <span className={c.gex >= 0 ? "positive" : "negative"}>
                    {compact(c.gex)}
                  </span>
                  <div className="gex-bar-track">
                    <div
                      className={`gex-bar ${c.gex < 0 ? "negative-bar" : ""}`}
                      style={{
                        width: `${(Math.abs(c.gex) / max) * 48}%`,
                        left:
                          c.gex < 0
                            ? `${50 - (Math.abs(c.gex) / max) * 48}%`
                            : "50%",
                      }}
                    />
                  </div>
                </button>
              ))}
              <div className="gex-axis">
                <span>−{compact(max)}</span>
                <span>0</span>
                <span>+{compact(max)}</span>
              </div>
            </div>
          </Panel>
          <Panel
            title="Chart Preview"
            className="preview-chart"
            action={<FullscreenButton />}
          >
            <Chart
              candles={candles}
              instrument={instrument}
              selectedLevel={selected ?? undefined}
              priceOnly
            />
          </Panel>
        </div>
        <div className="options-stack">
          <Panel
            title={`Options Chain (${[7, 14, 35][expiry]} DTE)`}
            action={
              <Select label="Options data view" value={view} onChange={setView}>
                <option>Open Interest</option>
                <option>Greeks</option>
              </Select>
            }
          >
            <div className="table-scroll">
              <table className="options-table">
                <thead>
                  <tr>
                    {filter !== "Puts" && (
                      <th colSpan={4} className="positive">
                        Calls
                      </th>
                    )}
                    <th>Strike</th>
                    {filter !== "Calls" && (
                      <th colSpan={4} className="negative">
                        Puts
                      </th>
                    )}
                  </tr>
                  <tr>
                    {filter !== "Puts" && (
                      <>
                        <th>Bid</th>
                        <th>Ask</th>
                        <th>{view === "Greeks" ? "Delta" : "Vol"}</th>
                        <th>{view === "Greeks" ? "Gamma" : "OI"}</th>
                      </>
                    )}
                    <th>Price</th>
                    {filter !== "Calls" && (
                      <>
                        <th>Bid</th>
                        <th>Ask</th>
                        <th>{view === "Greeks" ? "Delta" : "Vol"}</th>
                        <th>{view === "Greeks" ? "IV %" : "OI"}</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {chain.map((c) => (
                    <tr
                      key={c.strike}
                      className={
                        selected === c.strike
                          ? "selected"
                          : Math.abs(c.strike - price) < instrument.base / 1200
                            ? "atm"
                            : ""
                      }
                      onClick={() => setSelected(c.strike)}
                    >
                      {filter !== "Puts" && (
                        <>
                          <td className="positive">
                            {fmt(Math.max(0.01, c.call - 0.25))}
                          </td>
                          <td className="positive">{fmt(c.call + 0.25)}</td>
                          <td>
                            {view === "Greeks"
                              ? c.delta.toFixed(3)
                              : fmt(c.volume, 0)}
                          </td>
                          <td>
                            {view === "Greeks"
                              ? c.gamma.toFixed(4)
                              : fmt(c.coi, 0)}
                          </td>
                        </>
                      )}
                      <td className="strike">{fmt(c.strike, 0)}</td>
                      {filter !== "Calls" && (
                        <>
                          <td className="negative">
                            {fmt(Math.max(0.01, c.put - 0.25))}
                          </td>
                          <td className="negative">{fmt(c.put + 0.25)}</td>
                          <td>
                            {view === "Greeks"
                              ? (c.delta - 1).toFixed(3)
                              : fmt(Math.floor(c.volume * 0.85), 0)}
                          </td>
                          <td>
                            {view === "Greeks"
                              ? c.iv.toFixed(1)
                              : fmt(c.poi, 0)}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {selected !== null && (
              <div className="selected-strike">
                Selected strike: <b className="cyan">{fmt(selected)}</b> · IV{" "}
                {chain.find((c) => c.strike === selected)?.iv.toFixed(1)}%
              </div>
            )}
          </Panel>
          <Panel
            title={
              <>
                Options Flow <span className="muted">(Illustrative)</span>
              </>
            }
          >
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Side</th>
                  <th>Strike</th>
                  <th>Size</th>
                  <th>Premium</th>
                </tr>
              </thead>
              <tbody>
                {flow.map((c, i) => {
                  const option = chain[i % chain.length],
                    call = c.delta > 0;
                  return (
                    <tr key={c.time}>
                      <td>{timeLabel(c.time)}</td>
                      <td>
                        <span
                          className={`badge ${call ? "positive" : "negative"}`}
                        >
                          {call ? "Call" : "Put"}
                        </span>
                      </td>
                      <td>{fmt(option.strike, 0)}</td>
                      <td>{Math.floor(c.volume / 13)}</td>
                      <td className={call ? "positive" : "negative"}>
                        $
                        {compact(
                          (call ? option.call : option.put) *
                            Math.floor(c.volume / 13) *
                            instrument.multiplier,
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        </div>
      </div>
    </div>
  );
}
export function Liquidity({ instrument, candles }: ScreenProps) {
  const [opacity, setOpacity] = useState(0.75),
    [size, setSize] = useState(1),
    [bubbles, setBubbles] = useState(true),
    [zones, setZones] = useState(true),
    [absorption, setAbsorption] = useState(true),
    [reset, setReset] = useState(0);
  const b = book(
      instrument,
      candles.at(-1)!.close,
      candles.at(-1)!.trades.at(-1)!.time,
    ),
    bid = b.reduce((s, b) => s + b.bid, 0),
    ask = b.reduce((s, b) => s + b.ask, 0),
    buy = candles.reduce((s, c) => s + c.buy, 0),
    sell = candles.reduce((s, c) => s + c.sell, 0);
  const k = instrument.base / 6051.25;
  const hotZones = liquidityBook(
    instrument,
    candles.at(-1)!.close,
    candles.at(-1)!.trades.at(-1)!.time,
    instrument.base - 65 * k,
    instrument.base + 65 * k,
    instrument.tick * Math.max(1, Math.ceil((2 * k) / instrument.tick)),
  )
    .sort((a, b) => b.bid + b.ask - a.bid - a.ask)
    .slice(0, 4);
  return (
    <div className="workspace-two-col">
      <Panel className="main-chart-panel">
        <div className="chart-toolbar">
          <Timeframes />
          <div className="toolbar-right">
            <Toggle
              label="Heatmap"
              checked={zones}
              onChange={() => setZones(!zones)}
            />
            <Toggle
              label="Bubbles"
              checked={bubbles}
              onChange={() => setBubbles(!bubbles)}
            />
            <label className="range-control">
              Opacity
              <input
                aria-label="Heatmap opacity"
                type="range"
                min="0"
                max="1"
                step=".05"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
              />
            </label>
            <label className="range-control">
              Size
              <input
                aria-label="Bubble size"
                type="range"
                min=".3"
                max="2.5"
                step=".1"
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
              />
            </label>
            <button onClick={() => setReset(reset + 1)} title="Reset zoom">
              <RotateCcw size={14} />
            </button>
            <FullscreenButton />
          </div>
        </div>
        <Chart
          candles={candles}
          instrument={instrument}
          mode="liquidity"
          opacity={opacity}
          bubbleSize={size}
          bubbles={bubbles}
          zones={zones}
          absorption={absorption}
          resetKey={reset}
        />
        <div className="heat-legend">
          <span>Resting liquidity</span>
          <i />
          <span>Low</span>
          <span>High</span>
          <span className="legend-divider" />{" "}
          <span className="positive">● Buy trades</span>
          <span className="negative">● Sell trades</span>
        </div>
      </Panel>
      <aside className="analytics-sidebar">
        <Panel title="Liquidity Metrics">
          <Metric label="Bid Liquidity" value={compact(bid)} tone="positive" />
          <Metric label="Ask Liquidity" value={compact(ask)} tone="negative" />
          <Metric
            label="Book Imbalance"
            value={`${(((bid - ask) / (bid + ask)) * 100).toFixed(1)}%`}
            tone={bid > ask ? "positive" : "negative"}
          />
          <Metric
            label="Aggressive Buys"
            value={compact(buy)}
            tone="positive"
          />
          <Metric
            label="Aggressive Sells"
            value={compact(sell)}
            tone="negative"
          />
          <Metric
            label="Net Trade Delta"
            value={compact(buy - sell)}
            tone="positive"
          />
        </Panel>
        <Panel title="Controls">
          <div className="vertical-toggles">
            <Toggle
              label="Show Liquidity Zones"
              checked={zones}
              onChange={() => setZones(!zones)}
            />
            <Toggle
              label="Show Trade Bubbles"
              checked={bubbles}
              onChange={() => setBubbles(!bubbles)}
            />
            <Toggle
              label="Show Absorption"
              checked={absorption}
              onChange={() => setAbsorption(!absorption)}
            />
          </div>
        </Panel>
        <Panel title="Largest Resting Zones">
          {hotZones.map((row) => (
            <div className="liquidity-zone" key={row.price}>
              <span className={row.bid > row.ask ? "positive" : "negative"}>
                {fmt(row.price)}
              </span>
              <div className="liquidity-meter">
                <span
                  style={{
                    width: `${((row.bid + row.ask) / (hotZones[0].bid + hotZones[0].ask)) * 100}%`,
                  }}
                />
              </div>
              <small>
                {compact(row.bid + row.ask)} contracts ?{" "}
                {row.bid > row.ask ? "Bid" : "Ask"} liquidity
              </small>
            </div>
          ))}
        </Panel>
        <Panel title="Reading the Heatmap">
          <p className="help-text">
            Brighter bands indicate larger resting orders. Trade bubbles scale
            with executed volume. Gold outlines flag candles with a large
            directional delta.
          </p>
          <div className="demo-caption">
            Illustrative absorption · not a signal
          </div>
        </Panel>
      </aside>
    </div>
  );
}
export function OrderFlow(props: ScreenProps) {
  return <FootprintWorkspace {...props} />;
}
function TimeSales({ candles }: { candles: Candle[] }) {
  return (
    <table className="tape-table">
      <thead>
        <tr>
          <th>Time</th>
          <th>Price</th>
          <th>Size</th>
          <th>Side</th>
        </tr>
      </thead>
      <tbody>
        {candles
          .flatMap((c) => c.trades)
          .slice(-22)
          .reverse()
          .map((t, i) => (
            <tr key={`${t.time}-${i}`}>
              <td>{new Date(t.time * 1000).toISOString().slice(11, 19)}</td>
              <td className={t.side === "buy" ? "positive" : "negative"}>
                {fmt(t.price)}
              </td>
              <td>{t.size}</td>
              <td>
                <span
                  className={`badge ${t.side === "buy" ? "positive" : "negative"}`}
                >
                  {t.side === "buy" ? "B" : "S"}
                </span>
              </td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}
export function ProfileDom({ instrument, candles }: ScreenProps) {
  const s = useMarket(),
    [profile, setProfile] = useState(true),
    [anchor, setAnchor] = useState(false),
    [tpo, setTpo] = useState(false),
    [anchorStart, setAnchorStart] = useState<number | null>(null),
    [selected, setSelected] = useState<number | null>(null),
    price = candles.at(-1)!.close,
    depth = book(instrument, price, candles.at(-1)!.trades.at(-1)!.time),
    max = Math.max(...depth.flatMap((b) => [b.bid, b.ask])),
    p = profileLevels(
      anchor
        ? candles.filter(
            (c) =>
              c.time >=
              (anchorStart ?? candles[Math.floor(candles.length / 2)].time),
          )
        : candles,
      instrument,
    );
  return (
    <div className="profile-layout">
      <div className="profile-chart-stack">
        <Panel className="main-chart-panel">
          <div className="chart-toolbar">
            <Timeframes />
            <div className="toolbar-right">
              <Toggle
                label="Volume Profile"
                checked={profile}
                onChange={() => {
                  setProfile(!profile);
                  if (profile) setTpo(false);
                }}
              />
              <Toggle
                label="TPO"
                checked={tpo}
                onChange={() => {
                  setTpo(!tpo);
                  if (!tpo) setProfile(true);
                }}
              />
              <Select
                label="Profile session"
                value={anchor ? "Anchored" : "Session"}
                onChange={(v) => setAnchor(v === "Anchored")}
              >
                <option>Session</option>
                <option>Anchored</option>
              </Select>
              <FullscreenButton />
            </div>
          </div>
          {anchor && (
            <div className="anchor-toolbar">
              <label>
                Anchor start{" "}
                <Select
                  label="Profile anchor start"
                  value={
                    anchorStart ?? candles[Math.floor(candles.length / 2)].time
                  }
                  onChange={(v) => setAnchorStart(Number(v))}
                >
                  {candles
                    .filter(
                      (c, i) =>
                        i % 15 === 0 ||
                        c.time ===
                          (anchorStart ??
                            candles[Math.floor(candles.length / 2)].time),
                    )
                    .map((c) => (
                      <option value={c.time} key={c.time}>
                        {timeLabel(c.time)} UTC
                      </option>
                    ))}
                </Select>
              </label>
              <small>Volume since the selected session candle</small>
            </div>
          )}
          <Chart
            candles={candles}
            instrument={instrument}
            mode={profile ? "profile" : "normal"}
            anchor={anchor}
            anchorTime={anchorStart ?? undefined}
            tpo={tpo}
          />
        </Panel>
        <div className="profile-stats">
          <Panel title="Value Area High">
            <strong className="cyan">{fmt(p.vah)}</strong>
          </Panel>
          <Panel title="Point of Control">
            <strong className="gold">{fmt(p.poc)}</strong>
          </Panel>
          <Panel title="Value Area Low">
            <strong className="cyan">{fmt(p.val)}</strong>
          </Panel>
          <Panel title="Session VWAP">
            <strong>{fmt(vwap(candles))}</strong>
          </Panel>
        </div>
      </div>
      <Panel
        title="DOM (Depth of Market)"
        className="dom-panel"
        action={<span className="badge">{instrument.symbol}</span>}
      >
        <div className="dom-head">
          <span>Bid Size</span>
          <span>Price</span>
          <span>Ask Size</span>
        </div>
        <div className="dom-ladder">
          {depth.map((b, i) => (
            <button
              key={b.price}
              className={`dom-row ${i === 10 ? "at-market" : ""} ${selected === b.price ? "selected" : ""}`}
              onClick={() => setSelected(b.price)}
              title="Select a ladder price for a limit order"
            >
              <span className="depth-bid">
                <i style={{ width: `${(b.bid / max) * 100}%` }} />
                {b.bid || ""}
              </span>
              <strong>{fmt(b.price)}</strong>
              <span className="depth-ask">
                <i style={{ width: `${(b.ask / max) * 100}%` }} />
                {b.ask || ""}
              </span>
            </button>
          ))}
        </div>
        <div className="dom-action">
          <span>
            {selected
              ? `Limit @ ${fmt(selected)}`
              : "Select a price on the ladder"}
          </span>
          <div className="quick-orders">
            <button
              className="buy-button"
              disabled={selected === null || instrument.symbol === "SPX"}
              onClick={() =>
                s.place({
                  type: "Limit",
                  side: "Buy",
                  qty: 1,
                  price: selected!,
                })
              }
            >
              Buy 1
            </button>
            <button
              className="sell-button"
              disabled={selected === null || instrument.symbol === "SPX"}
              onClick={() =>
                s.place({
                  type: "Limit",
                  side: "Sell",
                  qty: 1,
                  price: selected!,
                })
              }
            >
              Sell 1
            </button>
          </div>
          <Metric label="Spread" value={`${instrument.tick} · 1 tick`} />
        </div>
      </Panel>
      <div className="tape-stack">
        <Panel title="Time & Sales" className="time-sales">
          <TimeSales candles={candles} />
        </Panel>
        <Panel title="Market Sessions">
          <OrderPanel instrument={instrument} candles={candles} small />
          <div className="session-summary">
            <Metric
              label="Position"
              value={
                s.positions.find((p) => p.symbol === instrument.symbol)?.qty ||
                "Flat"
              }
            />
            <Metric
              label="Working Orders"
              value={
                s.orders.filter(
                  (o) =>
                    o.status === "Working" && o.symbol === instrument.symbol,
                ).length
              }
            />
          </div>
        </Panel>
        <Panel title="Auction Context">
          <Metric
            label="Profile"
            value={
              anchor
                ? `From ${timeLabel(anchorStart ?? candles[Math.floor(candles.length / 2)].time)}`
                : "Full session"
            }
          />
          <Metric label="Current Price" value={fmt(price)} tone="positive" />
          <Metric label="Value Area" value="70% of volume" />
          <p className="help-text">
            Market depth and tape follow the active replay cursor.
          </p>
        </Panel>
      </div>
    </div>
  );
}
export function Intelligence({ instrument, candles }: ScreenProps) {
  const s = useMarket(),
    l = levels(instrument, candles.at(-1)!.close, useMarket.getState().expiry),
    price = candles.at(-1)!.close,
    [entry, setEntry] = useState(price),
    [stop, setStop] = useState(
      roundTick(price - (23.25 * instrument.base) / 6051.25, instrument.tick),
    ),
    [target, setTarget] = useState(l.call),
    [quantity, setQuantity] = useState(1),
    [budget, setBudget] = useState(1500),
    [planField, setPlanField] = useState("Entry"),
    [scenario, setScenario] = useState("Bullish Continuation"),
    [drawing, setDrawing] = useState(false),
    [reset, setReset] = useState(0);
  const r = risk(entry, stop, target, instrument.multiplier, quantity, budget);
  return (
    <div className="intelligence-screen">
      <div className="intelligence-top">
        <Panel className="main-chart-panel">
          <ChartToolbar
            drawing={drawing}
            setDrawing={setDrawing}
            onReset={() => setReset(reset + 1)}
          />
          <div className="plan-toolbar">
            <span>Trade planner</span>
            {["Entry", "Stop", "Target"].map((v) => (
              <button
                key={v}
                onClick={() => setPlanField(v)}
                className={planField === v ? "active" : ""}
              >
                {v}
              </button>
            ))}
            <small>Click chart to set {planField.toLowerCase()}</small>
          </div>
          <Chart
            candles={candles}
            instrument={instrument}
            mode="plan"
            entry={entry}
            stop={stop}
            target={target}
            resetKey={reset}
            drawing={drawing}
            onDraw={() => setDrawing(false)}
            onPlan={(p) => {
              const n = roundTick(p, instrument.tick);
              if (planField === "Entry") setEntry(n);
              if (planField === "Stop") setStop(n);
              if (planField === "Target") setTarget(n);
            }}
          />
        </Panel>
        <div className="scenario-stack">
          <Panel
            title={`Market Scenarios (${instrument.symbol})`}
            action={<span className="badge positive">Illustrative</span>}
          >
            {[
              {
                name: "Bullish Continuation",
                icon: ArrowUpRight,
                color: "positive",
                text: `Hold above ${fmt(l.flip, 0)} and target ${fmt(l.call, 0)}.`,
              },
              {
                name: "Range / Rotation",
                icon: Waves,
                color: "cyan",
                text: `Balance between ${fmt(Math.min(l.flip, price + 10), 0)} – ${fmt(Math.max(l.flip, price + 10), 0)}.`,
              },
              {
                name: "Bearish Reversal",
                icon: ArrowDownRight,
                color: "negative",
                text: `Rejection near ${fmt(price + 10, 0)} and retest ${fmt(l.put, 0)}.`,
              },
            ].map((v) => (
              <button
                className={`scenario-card ${scenario === v.name ? "selected" : ""}`}
                key={v.name}
                onClick={() => {
                  setScenario(v.name);
                  if (v.name === "Bullish Continuation") {
                    setEntry(price);
                    setStop(
                      roundTick(
                        price - (23.25 * instrument.base) / 6051.25,
                        instrument.tick,
                      ),
                    );
                    setTarget(
                      Math.max(
                        l.call,
                        roundTick(
                          price + (10 * instrument.base) / 6051.25,
                          instrument.tick,
                        ),
                      ),
                    );
                  } else if (v.name === "Bearish Reversal") {
                    setEntry(price);
                    setStop(
                      roundTick(
                        price + (15 * instrument.base) / 6051.25,
                        instrument.tick,
                      ),
                    );
                    setTarget(
                      Math.min(
                        l.put,
                        roundTick(
                          price - (10 * instrument.base) / 6051.25,
                          instrument.tick,
                        ),
                      ),
                    );
                  } else {
                    setEntry(price);
                    setStop(
                      roundTick(
                        price - (10 * instrument.base) / 6051.25,
                        instrument.tick,
                      ),
                    );
                    setTarget(
                      roundTick(
                        price + (10 * instrument.base) / 6051.25,
                        instrument.tick,
                      ),
                    );
                  }
                }}
              >
                <v.icon size={28} className={v.color} />
                <div>
                  <b>{v.name}</b>
                  <small>{v.text}</small>
                </div>
              </button>
            ))}
            <div className="demo-caption">
              Hypothetical scenarios · no predictive probabilities
            </div>
          </Panel>
          <Panel
            title={
              <>
                Risk / Reward Calculator{" "}
                <InfoTip text="Contract risk = |entry − stop| × contract multiplier × quantity. Position sizing rounds down." />
              </>
            }
          >
            <div className="risk-grid">
              <div className="risk-inputs">
                {[
                  ["Entry", entry, setEntry],
                  ["Stop", stop, setStop],
                  ["Target", target, setTarget],
                ].map(([label, value, setter]) => (
                  <label className="form-row" key={String(label)}>
                    {String(label)}
                    <input
                      type="number"
                      aria-label={`Plan ${label}`}
                      step={instrument.tick}
                      value={value as number}
                      onChange={(e) =>
                        (setter as (v: number) => void)(Number(e.target.value))
                      }
                    />
                  </label>
                ))}
                <label className="form-row">
                  Contracts
                  <input
                    aria-label="Plan quantity"
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(
                        Math.max(1, Math.floor(Number(e.target.value))),
                      )
                    }
                  />
                </label>
              </div>
              <div className="risk-results">
                <Metric label="Risk (pts)" value={fmt(r.points)} />
                <Metric
                  label="Reward (pts)"
                  value={fmt(r.reward)}
                  tone="positive"
                />
                <Metric
                  label="R:R Ratio"
                  value={r.ratio.toFixed(2)}
                  tone="cyan"
                />
                <Metric label="Risk ($)" value={fmt(r.loss)} />
                <Metric
                  label="Reward ($)"
                  value={fmt(r.profit)}
                  tone="positive"
                />
              </div>
            </div>
            <label className="form-row budget-row">
              Risk budget ($)
              <input
                aria-label="Risk budget"
                type="number"
                min="0"
                value={budget}
                onChange={(e) => setBudget(Math.max(0, Number(e.target.value)))}
              />
            </label>
            <Metric label="Max contracts within budget" value={r.size} />
            {!r.valid && (
              <div className="validation negative">
                Stop and target must be on opposite sides of entry.
              </div>
            )}
            <button
              className="plan-order"
              disabled={!r.valid || instrument.symbol === "SPX"}
              title={
                instrument.symbol === "SPX"
                  ? "SPX is an index. Paper orders require a futures contract."
                  : undefined
              }
              onClick={() =>
                s.place({
                  type: "Limit",
                  side: target > entry ? "Buy" : "Sell",
                  qty: quantity,
                  price: entry,
                  stop,
                  target,
                })
              }
            >
              Create paper bracket
            </button>
          </Panel>
        </div>
        <div className="calendar-stack">
          <EconomicCalendar />
          <Replay />
        </div>
      </div>
      {s.layout.journal && (
        <>
          <ResizeHandle field="journalHeight" vertical />
          <Journal instrument={instrument} candles={candles} />
        </>
      )}
    </div>
  );
}
function EconomicCalendar() {
  const [filter, setFilter] = useState("All events");
  const events = [
    ["13:30", "Core PCE m/m", "High", "0.3%", "0.2%"],
    ["13:30", "PCE m/m", "High", "0.4%", "0.3%"],
    ["15:00", "UoM Sentiment", "Medium", "71.5", "70.9"],
    ["15:00", "Inflation Exp.", "Medium", "3.2%", "3.1%"],
    ["17:00", "Fed Speaker", "Medium", "—", "—"],
  ];
  return (
    <Panel
      title={
        <>
          <CalendarDays size={17} /> Economic Calendar
        </>
      }
      action={
        <Select label="Calendar filter" value={filter} onChange={setFilter}>
          <option>All events</option>
          <option>High impact</option>
        </Select>
      }
    >
      <table className="calendar-table">
        <thead>
          <tr>
            <th>UTC</th>
            <th>Event</th>
            <th>Impact</th>
            <th>Forecast</th>
            <th>Prev.</th>
          </tr>
        </thead>
        <tbody>
          {events
            .filter((e) => filter === "All events" || e[2] === "High")
            .map((e, i) => (
              <tr key={i}>
                <td>{e[0]}</td>
                <td>{e[1]}</td>
                <td>
                  <span
                    className={e[2] === "High" ? "negative" : "gold"}
                    title={e[2]}
                  >
                    ▮▮▮
                  </span>
                </td>
                <td>{e[3]}</td>
                <td>{e[4]}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <div className="demo-caption">
        Sample events · not a live economic calendar
      </div>
    </Panel>
  );
}
export function Replay() {
  const s = useMarket();
  return (
    <Panel
      title={
        <>
          <RotateCcw size={17} /> Market Replay
        </>
      }
    >
      <div className="replay-settings">
        <Select
          label="Replay session"
          value={s.day}
          onChange={(v) => s.seek(1, Number(v))}
        >
          <option value="0">Mar 16, 2026</option>
          <option value="1">Mar 17, 2026</option>
          <option value="2">Mar 18, 2026</option>
        </Select>
        <label>
          Speed{" "}
          <Select
            label="Replay speed"
            value={s.speed}
            onChange={(v) => s.set({ speed: Number(v) })}
          >
            {[1, 5, 10, 25].map((v) => (
              <option value={v} key={v}>
                {v}×
              </option>
            ))}
          </Select>
        </label>
      </div>
      <div className="replay-buttons">
        <button aria-label="Replay start" onClick={() => s.seek(1)}>
          <ChevronFirst size={18} />
        </button>
        <button
          aria-label="Previous candle"
          onClick={() => s.seek(Math.max(1, s.cursor - 1))}
        >
          <ChevronsLeft size={18} />
        </button>
        <button
          className="play-button"
          aria-label={s.playing ? "Pause replay" : "Play replay"}
          onClick={() =>
            s.set({
              playing: !s.playing,
              mode: "replay",
              resumeMode: "replay",
              liveTick: 13,
              cursor: s.cursor === 330 ? 1 : s.cursor,
            })
          }
        >
          {s.playing ? <Pause size={22} /> : <Play size={22} />}
        </button>
        <button aria-label="Next candle" onClick={s.advance}>
          <ChevronsRight size={18} />
        </button>
        <button aria-label="Replay end" onClick={() => s.seek(330)}>
          <ChevronLast size={18} />
        </button>
      </div>
      <input
        className="replay-range"
        aria-label="Replay timeline"
        type="range"
        min="1"
        max="330"
        value={s.cursor}
        onChange={(e) => s.seek(Number(e.target.value))}
      />
      <div className="replay-time">
        {timeLabel(1773651600 + (s.cursor - 1) * 60)} <span>/ 14:29 UTC</span>
      </div>
      <div className="demo-caption">Paper fills use the next replay close.</div>
    </Panel>
  );
}
function Journal({ instrument, candles }: ScreenProps) {
  const s = useMarket(),
    [tab, setTab] = useState("Trades"),
    [note, setNote] = useState(""),
    [selected, setSelected] = useState<string | null>(null);
  const entries =
      tab === "Sample History" ? s.sampleAccount.journal : s.journal,
    closed = entries.filter((e) => e.qty > 0),
    wins = closed.filter((e) => e.pnl > 0).length;
  const selectedEntry = entries.find((e) => e.id === selected);
  const performance = useMemo(
    () =>
      closed.map((_, i) =>
        closed.slice(0, i + 1).reduce((s, e) => s + e.pnl, 0),
      ),
    [closed],
  );
  return (
    <Panel className="journal">
      <div className="journal-header">
        <h3>
          <BookOpen size={18} /> Trade Journal{" "}
          {s.accountMode === "sample" && (
            <span className="badge gold">SAMPLE ACCOUNT</span>
          )}
        </h3>
        <div className="tab-row">
          {["Trades", "Notes", "Performance", "Sample History"].map((t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <button className="outline-accent" onClick={() => setTab("Notes")}>
          <Plus size={15} /> New Note
        </button>
        <span className="muted">Saved locally</span>
      </div>
      <div className="journal-grid">
        <div className="journal-table">
          {tab === "Notes" ? (
            <div className="journal-editor">
              <label htmlFor="journal-note">
                Session note · {instrument.symbol} @{" "}
                {fmt(candles.at(-1)!.close)}
              </label>
              <textarea
                id="journal-note"
                placeholder="Capture your setup, thesis, and trade review…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button
                className="outline-accent"
                disabled={!note.trim()}
                onClick={() => {
                  s.addNote(note.trim());
                  setNote("");
                  setTab("Trades");
                }}
              >
                Save journal note
              </button>
            </div>
          ) : tab === "Performance" ? (
            <div className="performance-chart">
              <h3>Realized equity · ${fmt(s.realized)}</h3>
              {performance.length > 1 ? (
                <Sparkline filled values={performance} />
              ) : (
                <p className="muted">
                  Close paper positions to build your equity curve.
                </p>
              )}
            </div>
          ) : entries.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Symbol</th>
                    <th>Direction</th>
                    <th>Entry</th>
                    <th>Exit</th>
                    <th>Qty</th>
                    <th>P/L ($)</th>
                    <th>Type</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => (
                    <tr
                      key={e.id}
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelected(e.id);
                        }
                      }}
                      aria-label={`Review ${e.symbol} ${e.direction} journal entry`}
                      className={selected === e.id ? "selected" : ""}
                      onClick={() => setSelected(e.id)}
                    >
                      <td>{e.date}</td>
                      <td>{e.symbol}</td>
                      <td
                        className={
                          e.direction === "Short" ? "negative" : "positive"
                        }
                      >
                        {e.direction}
                      </td>
                      <td>{fmt(e.entry)}</td>
                      <td>{fmt(e.exit)}</td>
                      <td>{e.qty}</td>
                      <td className={e.pnl >= 0 ? "positive" : "negative"}>
                        {e.pnl > 0 ? "+" : ""}
                        {fmt(e.pnl)}
                      </td>
                      <td>
                        <span className="badge">
                          {e.sample ? "Sample" : e.qty ? "Paper trade" : "Note"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <BookOpen size={25} />
              <b>Your next trade starts with a plan.</b>
              <small>Closed paper trades and journal notes appear here.</small>
              <button onClick={() => setTab("Notes")}>
                Write a session note
              </button>
            </div>
          )}
        </div>
        <Panel title="Trade Note (Selected)">
          <p className="trade-note">
            {selectedEntry?.note ||
              "Select a journal entry to review your notes. Use the chart planner above to explore an entry, stop, and target before placing a paper trade."}
          </p>
          <div className="tag-row">
            <span className="badge">{instrument.symbol}</span>
            <span className="badge">Simulated</span>
            <span className="badge">Local</span>
          </div>
        </Panel>
        <Panel
          title={
            <>
              <BarChart3 size={16} /> Performance (Paper)
            </>
          }
        >
          <Metric label="Closed Trades" value={closed.length} />
          <Metric
            label="Win Rate"
            value={
              closed.length
                ? `${((wins / closed.length) * 100).toFixed(0)}%`
                : "—"
            }
            tone="positive"
          />
          <Metric
            label="Net P/L"
            value={`$${fmt(closed.reduce((sum, e) => sum + e.pnl, 0))}`}
            tone={
              closed.reduce((sum, e) => sum + e.pnl, 0) >= 0
                ? "positive"
                : "negative"
            }
          />
          <Metric label="Journal Entries" value={entries.length} />
        </Panel>
      </div>
    </Panel>
  );
}
