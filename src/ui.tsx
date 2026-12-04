import type { ReactNode } from "react";
import {
  Check,
  ChevronDown,
  Info,
  Maximize2,
  Minimize2,
  RotateCcw,
  Minus,
  Plus,
} from "lucide-react";
import { accountTotals, useMarket } from "./store";
import { fmt, instruments, marketCandles } from "./market";
import type { Candle, Instrument } from "./market";
export function Panel({
  title,
  children,
  action,
  className = "",
}: {
  title?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="panel-heading">
          <h3>{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Toggle({
  label,
  checked,
  onChange,
  disabled = false,
  title,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      className={`toggle ${checked ? "checked" : ""}`}
      onClick={onChange}
      aria-pressed={checked}
      disabled={disabled}
      title={title}
    >
      <span className="checkbox">{checked && <Check size={11} />}</span>
      {label}
    </button>
  );
}
export function Select({
  value,
  onChange,
  children,
  label,
}: {
  value: string | number;
  onChange: (v: string) => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <span className="select-wrap">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
      <ChevronDown size={13} />
    </span>
  );
}
export function Metric({
  label,
  value,
  tone = "",
}: {
  label: string;
  value: ReactNode;
  tone?: string;
}) {
  return (
    <div className="metric-row">
      <span>{label}</span>
      <strong className={tone}>{value}</strong>
    </div>
  );
}
export function InfoTip({ text }: { text: string }) {
  return (
    <span className="info-tip" title={text}>
      <Info size={13} />
    </span>
  );
}
export function Timeframes() {
  const s = useMarket();
  return (
    <div className="segmented timeframes">
      {[1, 3, 5, 15, 30, 60, 240, 1440].map((t) => (
        <button
          key={t}
          className={s.timeframe === t ? "active" : ""}
          onClick={() => s.set({ timeframe: t })}
        >
          {t === 1440 ? "D" : t >= 60 ? `${t / 60}h` : `${t}m`}
        </button>
      ))}
    </div>
  );
}
export function ChartToolbar({
  drawing,
  setDrawing,
  onReset,
}: {
  drawing: boolean;
  setDrawing: (v: boolean) => void;
  onReset: () => void;
}) {
  const s = useMarket();
  const [indicatorOpen, setIndicatorOpen] = ReactUseState(false);
  return (
    <div className="chart-toolbar">
      <Timeframes />
      <div className="toolbar-right">
        <div className="popover-anchor">
          <button
            onClick={() => setIndicatorOpen(!indicatorOpen)}
            className={indicatorOpen ? "active" : ""}
          >
            ⌁ <span>Indicators</span>
          </button>
          {indicatorOpen && (
            <div className="popover indicator-popover">
              {(["volume", "cvd", "showVwap"] as const).map((key, i) => (
                <Toggle
                  key={key}
                  label={["Volume", "Cumulative delta", "VWAP"][i]}
                  checked={s[key]}
                  onChange={() => s.set({ [key]: !s[key] })}
                />
              ))}
            </div>
          )}
        </div>
        <button
          className={drawing ? "active" : ""}
          onClick={() => setDrawing(!drawing)}
          aria-label={drawing ? "Place level" : "Drawing"}
          title="Click chart to place a horizontal level"
        >
          ╱ <span>{drawing ? "Place level" : "Drawing"}</span>
        </button>
        <Toggle
          label="Gamma Levels"
          disabled={!instruments.find((i) => i.symbol === s.symbol)?.options}
          title={
            !instruments.find((i) => i.symbol === s.symbol)?.options
              ? "Options analytics are unavailable for this instrument"
              : undefined
          }
          checked={
            s.gamma && !!instruments.find((i) => i.symbol === s.symbol)?.options
          }
          onChange={() => s.set({ gamma: !s.gamma })}
        />
        <Toggle
          label="Option Walls"
          disabled={!instruments.find((i) => i.symbol === s.symbol)?.options}
          title={
            !instruments.find((i) => i.symbol === s.symbol)?.options
              ? "Options analytics are unavailable for this instrument"
              : undefined
          }
          checked={
            s.walls && !!instruments.find((i) => i.symbol === s.symbol)?.options
          }
          onChange={() => s.set({ walls: !s.walls })}
        />
        <Toggle
          label="VWAP"
          checked={s.showVwap}
          onChange={() => s.set({ showVwap: !s.showVwap })}
        />
        <button
          className="icon-button"
          onClick={onReset}
          title="Reset chart zoom and drawings"
        >
          <RotateCcw size={15} />
        </button>
        <FullscreenButton />
      </div>
    </div>
  );
}
export function FullscreenButton() {
  const s = useMarket();
  return (
    <button
      className="icon-button"
      title={s.chartFullscreen ? "Exit fullscreen chart" : "Fullscreen chart"}
      aria-label={
        s.chartFullscreen ? "Exit fullscreen chart" : "Fullscreen chart"
      }
      onClick={() => s.set({ chartFullscreen: !s.chartFullscreen })}
    >
      {s.chartFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
    </button>
  );
}
import { useState as ReactUseState } from "react";
export function Sparkline({
  values,
  color = "#00d982",
  filled = false,
}: {
  values: number[];
  color?: string;
  filled?: boolean;
}) {
  const min = Math.min(...values),
    range = Math.max(...values) - min || 1,
    points = values
      .map(
        (v, i) =>
          `${(i / Math.max(1, values.length - 1)) * 300},${56 - ((v - min) / range) * 47}`,
      )
      .join(" ");
  return (
    <svg viewBox="0 0 300 65" preserveAspectRatio="none" className="sparkline">
      <defs>
        <linearGradient
          id={`spark${color.replace("#", "")}`}
          x1="0"
          x2="0"
          y1="0"
          y2="1"
        >
          <stop stopColor={color} stopOpacity=".25" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {filled && (
        <polygon
          points={`0,65 ${points} 300,65`}
          fill={`url(#spark${color.replace("#", "")})`}
        />
      )}
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
export function OrderPanel({
  instrument,
  candles,
  small = false,
}: {
  instrument: Instrument;
  candles: Candle[];
  small?: boolean;
}) {
  const s = useMarket(),
    price = candles.at(-1)!.close;
  const [side, setSide] = ReactUseState<"Buy" | "Sell">("Buy"),
    [type, setType] = ReactUseState<"Market" | "Limit" | "Stop">("Limit"),
    [qty, setQty] = ReactUseState(1),
    [limit, setLimit] = ReactUseState(price),
    [stop, setStop] = ReactUseState(""),
    [target, setTarget] = ReactUseState(""),
    [tab, setTab] = ReactUseState("Order");
  const position = s.positions.find((p) => p.symbol === instrument.symbol);
  const [reduce, setReduce] = ReactUseState(false),
    [post, setPost] = ReactUseState(false);
  const submit = () => {
    if (
      reduce &&
      (!position ||
        position.qty * (side === "Buy" ? 1 : -1) > 0 ||
        qty > Math.abs(position.qty))
    ) {
      s.set({
        notice:
          "Reduce only requires an opposing quantity within the open position.",
      });
      return;
    }
    if (
      post &&
      (type !== "Limit" || (side === "Buy" ? limit >= price : limit <= price))
    ) {
      s.set({
        notice: "Post only requires a limit price away from the market.",
      });
      return;
    }
    s.place({
      side,
      type,
      qty,
      price: type === "Market" ? price : limit,
      stop: stop ? Number(stop) : undefined,
      target: target ? Number(target) : undefined,
      reduceOnly: reduce,
      postOnly: post,
    });
  };
  if (small)
    return (
      <>
        {instrument.symbol === "SPX" && (
          <div className="demo-caption">
            SPX is an index. Select a futures contract to paper trade.
          </div>
        )}
        <div className="quick-orders">
          <button
            className="buy-button"
            disabled={instrument.symbol === "SPX"}
            onClick={() =>
              s.place({ side: "Buy", type: "Market", qty: 1, price })
            }
          >
            Buy Mkt
          </button>
          <button
            className="sell-button"
            disabled={instrument.symbol === "SPX"}
            onClick={() =>
              s.place({ side: "Sell", type: "Market", qty: 1, price })
            }
          >
            Sell Mkt
          </button>
        </div>
        <div className="quick-orders tiny">
          <button
            onClick={() =>
              s.place({
                side: "Buy",
                type: "Limit",
                qty: 1,
                price: price - instrument.tick,
              })
            }
          >
            Buy Limit
          </button>
          <button
            onClick={() =>
              s.place({
                side: "Sell",
                type: "Limit",
                qty: 1,
                price: price + instrument.tick,
              })
            }
          >
            Sell Limit
          </button>
          <button onClick={() => s.close(instrument.symbol)}>Flatten</button>
          <button
            onClick={() =>
              s.orders
                .filter(
                  (o) =>
                    o.symbol === instrument.symbol && o.status === "Working",
                )
                .forEach((o) => s.cancel(o.id))
            }
          >
            Cancel All
          </button>
        </div>
      </>
    );
  return (
    <aside className="trading-sidebar">
      <Panel className="order-panel">
        <div
          className="paper-label"
          title="Simulation only; no broker connection"
        >
          ▷ &nbsp; Paper Trading <span>⌄</span>
        </div>
        <div className="tab-row">
          {["Order", "Bracket", "Orders"].map((t) => (
            <button
              className={tab === t ? "active" : ""}
              key={t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "Orders" ? (
          <div className="orders-list">
            {s.orders.length === 0 ? (
              <div className="empty-state">
                No paper orders yet.
                <small>Place your first simulated trade.</small>
              </div>
            ) : (
              s.orders.slice(0, 12).map((o) => (
                <div className="order-item" key={o.id}>
                  <b className={o.side === "Buy" ? "positive" : "negative"}>
                    {o.side} {o.qty} {o.symbol}
                  </b>
                  <span>
                    {o.type} · {fmt(o.price)}
                  </span>
                  <small>{o.status}</small>
                  {o.status === "Working" && (
                    <button onClick={() => s.cancel(o.id)}>Cancel</button>
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            <div className="buy-sell">
              <button
                className={side === "Buy" ? "buy-button" : ""}
                onClick={() => setSide("Buy")}
              >
                Buy
              </button>
              <button
                className={side === "Sell" ? "sell-button" : ""}
                onClick={() => setSide("Sell")}
              >
                Sell
              </button>
            </div>
            <label className="form-row">
              Order Type
              <Select
                label="Order type"
                value={type}
                onChange={(v) => setType(v as typeof type)}
              >
                {["Limit", "Market", "Stop"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </Select>
            </label>
            <label className="form-row">
              Quantity
              <div className="stepper">
                <input
                  aria-label="Order quantity"
                  type="number"
                  min="1"
                  max="1000"
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                />
                <button
                  title="Decrease quantity"
                  onClick={() => setQty(Math.max(1, qty - 1))}
                >
                  <Minus size={13} />
                </button>
                <button
                  title="Increase quantity"
                  disabled={qty >= 1000}
                  onClick={() => setQty(Math.min(1000, qty + 1))}
                >
                  <Plus size={13} />
                </button>
              </div>
            </label>
            {type !== "Market" && (
              <label className="form-row">
                {type} Price
                <input
                  aria-label="Order price"
                  type="number"
                  step={instrument.tick}
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                />
              </label>
            )}
            <label className="form-row">
              Time in Force<span className="field-static">GTC · local</span>
            </label>
            {tab === "Bracket" && (
              <>
                <label className="form-row">
                  Stop loss
                  <input
                    aria-label="Stop loss"
                    type="number"
                    step={instrument.tick}
                    placeholder={fmt(price - 20)}
                    value={stop}
                    onChange={(e) => setStop(e.target.value)}
                  />
                </label>
                <label className="form-row">
                  Take profit
                  <input
                    aria-label="Take profit"
                    type="number"
                    step={instrument.tick}
                    placeholder={fmt(price + 30)}
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                  />
                </label>
              </>
            )}
            <div className="check-row">
              <Toggle
                label="Reduce Only"
                checked={reduce}
                onChange={() => setReduce(!reduce)}
              />
              <Toggle
                label="Post Only"
                checked={post}
                onChange={() => setPost(!post)}
              />
            </div>
            <button
              className={`execute-button ${side === "Buy" ? "buy-button" : "sell-button"}`}
              disabled={instrument.symbol === "SPX"}
              onClick={submit}
            >
              {side} {instrument.symbol} @{" "}
              {fmt(type === "Market" ? price : limit)}
            </button>
            <div className="order-estimate">
              <span>
                Tick value: ${fmt(instrument.tick * instrument.multiplier)}
              </span>
              <span>Qty: {qty}</span>
            </div>
            <div className="demo-caption">
              Local paper account · No real execution
            </div>
          </>
        )}
      </Panel>
      <Panel
        title="Position (Paper)"
        action={
          <span className={`badge ${position ? "positive" : ""}`}>
            {position ? (position.qty > 0 ? "Long" : "Short") : "Flat"}
          </span>
        }
      >
        <div className="position-grid">
          <Metric
            label="Avg Price"
            value={position ? fmt(position.avg) : "—"}
          />
          <Metric label="Qty" value={position?.qty || 0} />
          <Metric
            label="Unrealized"
            value={`$${fmt(position ? (price - position.avg) * position.qty * instrument.multiplier : 0)}`}
            tone={
              position && (price - position.avg) * position.qty < 0
                ? "negative"
                : "positive"
            }
          />
          <Metric label="Realized" value={`$${fmt(s.realized)}`} />
          <Metric label="Balance" value={`$${fmt(accountTotals(s).balance)}`} />
          <Metric label="Equity" value={`$${fmt(accountTotals(s).equity)}`} />
        </div>
        {position && (
          <>
            <div className="protection-row">
              <input
                aria-label="Position stop"
                placeholder="Stop price"
                type="number"
                step={instrument.tick}
                defaultValue={position.stop ?? ""}
                onBlur={(e) =>
                  s.protect(
                    instrument.symbol,
                    e.target.value ? Number(e.target.value) : undefined,
                    position.target,
                  )
                }
              />
              <input
                aria-label="Position target"
                placeholder="Target price"
                type="number"
                step={instrument.tick}
                defaultValue={position.target ?? ""}
                onBlur={(e) =>
                  s.protect(
                    instrument.symbol,
                    position.stop,
                    e.target.value ? Number(e.target.value) : undefined,
                  )
                }
              />
            </div>
            <button
              className="close-position"
              onClick={() => s.close(instrument.symbol)}
            >
              Close position
            </button>
          </>
        )}
      </Panel>
      <div className="connection">
        <span /> Simulation engine connected <small>LOCAL · NO NETWORK</small>
      </div>
    </aside>
  );
}
export function Watchlist() {
  const s = useMarket(),
    [query, setQuery] = ReactUseState("");
  return (
    <aside className="watchlist panel">
      <div className="panel-heading">
        <h3>Watchlist</h3>
        <span className="muted">{instruments.length} symbols</span>
      </div>
      <div className="watch-search">
        <span>⌕</span>
        <input
          aria-label="Search watchlist"
          placeholder="Search symbol…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="watch-header">
        <span>Symbol</span>
        <span>Last</span>
        <span>Chg %</span>
      </div>
      {instruments
        .filter((i) =>
          `${i.symbol} ${i.name}`.toLowerCase().includes(query.toLowerCase()),
        )
        .map((i) => {
          const data = marketCandles(i.symbol, s.day, s.cursor, s.liveTick),
            p = data.at(-1)!.close,
            change = (p / data[0].open - 1) * 100;
          return (
            <button
              key={i.symbol}
              className={`watch-row ${s.symbol === i.symbol ? "selected" : ""}`}
              onClick={() => s.select(i.symbol)}
            >
              <b>{i.symbol}</b>
              <span>{fmt(p, i.tick < 1 ? 2 : 0)}</span>
              <span className={change >= 0 ? "positive" : "negative"}>
                {change >= 0 ? "+" : ""}
                {change.toFixed(2)}%
              </span>
            </button>
          );
        })}
      <div className="watch-footer">
        <span className="live-dot" /> DEMO MARKET DATA
        <br />
        <small>
          Deterministic session
          <br />
          Mar {16 + s.day}, 2026 · UTC
        </small>
      </div>
    </aside>
  );
}
