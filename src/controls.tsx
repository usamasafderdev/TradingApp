import { useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import {
  Bell,
  ChevronRight,
  LayoutPanelLeft,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { accountTotals, currentCandles, useMarket } from "./store";
import type { AlertRule, Layout } from "./store";
import { fmt, instruments, levels, timeLabel } from "./market";
import { Metric, Select, Toggle } from "./ui";
export function MarketControls({ openSettings }: { openSettings: () => void }) {
  const s = useMarket(),
    [panels, setPanels] = useState(false);
  const candle = currentCandles(s).at(-1)!;
  return (
    <div className="market-controls">
      <div className="market-modes" role="group" aria-label="Market mode">
        <button
          className={s.mode === "live" ? "active live-active" : ""}
          onClick={() => s.setMode("live")}
          aria-pressed={s.mode === "live"}
        >
          <span className="live-dot" />
          Simulated Live
        </button>
        <button
          className={s.mode === "replay" ? "active" : ""}
          onClick={() => s.setMode("replay")}
          aria-pressed={s.mode === "replay"}
        >
          Historical Replay
        </button>
        <button
          className={s.mode === "paused" ? "active" : ""}
          onClick={() => s.setMode("paused")}
          aria-pressed={s.mode === "paused"}
        >
          <Pause size={12} />
          Paused
        </button>
      </div>
      <span className="market-clock" data-testid="market-clock">
        {timeLabel(candle.trades.at(-1)!.time)}:
        {new Date(candle.trades.at(-1)!.time * 1000)
          .toISOString()
          .slice(17, 19)}{" "}
        UTC{" "}
        <small>
          {s.cursor}m · {s.liveTick}/13 trades
        </small>
      </span>
      {s.mode === "paused" && (
        <button
          className="resume-market"
          onClick={() => {
            if (s.resumeMode === "live") s.setMode("live");
            else {
              if (s.cursor >= 330) s.seek(1);
              s.set({ mode: "replay", playing: true });
            }
          }}
        >
          <Play size={12} />
          Resume
        </button>
      )}
      {s.mode === "replay" && (
        <button
          aria-label={
            s.playing ? "Pause market playback" : "Play market playback"
          }
          onClick={() => {
            if (s.cursor >= 330) s.seek(1);
            s.set({ playing: !s.playing, mode: "replay", liveTick: 13 });
          }}
        >
          {s.playing ? <Pause size={12} /> : <Play size={12} />}{" "}
          {s.playing ? "Pause" : "Play"}
        </button>
      )}
      <button
        className="icon-button"
        title="Reset market to the midday sample; account history is retained"
        aria-label="Reset market"
        onClick={() => {
          const live = s.mode === "live";
          s.seek(180);
          s.set({ notice: "Market reset · account history retained" });
          if (live) s.setMode("live");
        }}
      >
        <RotateCcw size={13} />
      </button>
      <span
        className={`account-mode badge ${s.accountMode === "sample" ? "gold" : "cyan"}`}
      >
        {s.accountMode === "sample"
          ? "ISOLATED SAMPLE ACCOUNT"
          : "PAPER ACCOUNT"}
      </span>
      <div className="workspace-controls">
        <div className="popover-anchor">
          <button
            aria-label="Panel visibility"
            onClick={() => setPanels(!panels)}
          >
            <LayoutPanelLeft size={14} />
            Panels
          </button>
          {panels && (
            <div className="popover panels-popover">
              {(["watchlist", "trading", "overview", "journal"] as const).map(
                (key, i) => (
                  <Toggle
                    key={key}
                    label={
                      [
                        "Watchlist",
                        "Trading panel",
                        "Market overview",
                        "Trade journal",
                      ][i]
                    }
                    checked={s.layout[key]}
                    onChange={() => s.updateLayout({ [key]: !s.layout[key] })}
                  />
                ),
              )}
              <button
                onClick={() => {
                  setPanels(false);
                  openSettings();
                }}
              >
                Resize & save workspace
              </button>
            </div>
          )}
        </div>
        <button title="Workspace preferences" onClick={openSettings}>
          Workspace
        </button>
        <button
          className="start-guide"
          onClick={() =>
            s.guideStep === null
              ? s.startGuide()
              : s.guideStep === 10
                ? s.exitGuide()
                : s.nextGuide()
          }
        >
          <Play size={13} />
          {s.guideStep === null
            ? "Start Guided Demo"
            : `Demo · ${s.guideStep + 1}/11`}
        </button>
      </div>
    </div>
  );
}
const guide = [
  [
    "Your trading workspace",
    "Market movement is running now. This isolated sample account protects your own orders and journal.",
  ],
  [
    "Switch instruments",
    "Nasdaq has its own deterministic price path, tick size and contract multiplier. Select any instrument to explore.",
  ],
  [
    "Read the key levels",
    "Call Wall, Put Wall and Gamma Flip come from the same option model used in the analytics workspace.",
  ],
  [
    "Explore options analytics",
    "Choose an expiration, inspect Greeks, or select a GEX strike to mark it on the chart preview.",
  ],
  [
    "Inspect evolving liquidity",
    "Resting orders build, drift and fade. Hover a band or change opacity and bubble size.",
  ],
  [
    "Read the auction footprint",
    "Bid and ask executions share a real price axis. Explore imbalance filters and select a price level.",
  ],
  [
    "Explore profile and depth",
    "The profile, price ladder and tape follow the same market cursor. Select a ladder price to prepare a limit order.",
  ],
  [
    "A protected paper trade",
    "A sample long is open with a valid stop and target. Next advances the known session to demonstrate protective executions.",
  ],
  [
    "Protection in action",
    "The engine executed a target exit and a stop exit on actual subsequent sample prices. Both are recorded in the sample journal.",
  ],
  [
    "Replay the historical session",
    "Playback advances the shared session. Try speed, timeline, pause and step controls.",
  ],
  [
    "Review the complete workflow",
    "Review sample executions and performance below. Exit restores your own account; sample history stays available in the journal.",
  ],
];
export function GuidedDemo() {
  const s = useMarket(),
    [details, setDetails] = useState(true);
  if (s.guideStep === null) return null;
  const [title, text] = guide[s.guideStep];
  return (
    <section
      className={`guided-banner ${details ? "" : "guide-collapsed"}`}
      aria-label="Guided client demo"
    >
      <div className="guide-progress">
        <span>{s.guideStep + 1}</span>
        <div>
          <strong>{title}</strong>
          {details && <p>{text}</p>}
        </div>
      </div>
      <div className="guide-actions">
        <button onClick={() => setDetails(!details)}>
          {details ? "Hide tips" : "Show tips"}
        </button>
        <button
          aria-label="Restart guided demo"
          title="Restart guided demo"
          onClick={s.startGuide}
        >
          <RotateCcw size={14} />
        </button>
        <button onClick={s.exitGuide}>Exit demo</button>
        {s.guideStep < 10 ? (
          <button className="outline-accent" onClick={s.nextGuide}>
            Next step
            <ChevronRight size={14} />
          </button>
        ) : (
          <button className="outline-accent" onClick={s.exitGuide}>
            Finish demo
          </button>
        )}
      </div>
    </section>
  );
}
export function ResizeHandle({
  field,
  vertical = false,
}: {
  field: "sideWidth" | "watchWidth" | "journalHeight";
  vertical?: boolean;
}) {
  const s = useMarket(),
    start = useRef<{ point: number; value: number } | null>(null),
    min = field === "watchWidth" ? 160 : field === "sideWidth" ? 240 : 175,
    max = field === "watchWidth" ? 280 : field === "sideWidth" ? 400 : 340;
  const update = (value: number) =>
    s.updateLayout({
      [field]: Math.round(Math.max(min, Math.min(max, value))),
    });
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    const delta = (vertical ? e.clientY : e.clientX) - start.current.point;
    update(start.current.value + delta * (field === "watchWidth" ? 1 : -1));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      update(
        s.layout[field] +
          (["ArrowRight", "ArrowUp"].includes(e.key) ? 10 : -10),
      );
    }
  };
  return (
    <div
      className={`resize-handle ${vertical ? "horizontal" : ""}`}
      role="separator"
      tabIndex={0}
      aria-label={`Resize ${field === "sideWidth" ? "trading panel" : field === "watchWidth" ? "watchlist" : "journal"}`}
      aria-orientation={vertical ? "horizontal" : "vertical"}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={s.layout[field]}
      onKeyDown={key}
      onPointerDown={(e) => {
        start.current = {
          point: vertical ? e.clientY : e.clientX,
          value: s.layout[field],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={(e) => {
        start.current = null;
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
    />
  );
}
export function WorkspacePreferences() {
  const s = useMarket(),
    [name, setName] = useState("Client workspace"),
    [confirm, setConfirm] = useState(false);
  return (
    <>
      <div className="settings-group workspace-preferences">
        <h4>Workspace layout</h4>
        {(["watchlist", "trading", "overview", "journal"] as const).map(
          (key, i) => (
            <Toggle
              key={key}
              label={
                [
                  "Watchlist panel",
                  "Trading panel",
                  "Overview panel",
                  "Journal panel",
                ][i]
              }
              checked={s.layout[key]}
              onChange={() => s.updateLayout({ [key]: !s.layout[key] })}
            />
          ),
        )}
        {[
          ["watchWidth", "Watchlist width", 160, 280],
          ["sideWidth", "Trading panel width", 240, 400],
          ["journalHeight", "Journal height", 175, 340],
        ].map(([key, label, min, max]) => (
          <label className="layout-slider" key={String(key)}>
            {label}
            <input
              aria-label={String(label)}
              type="range"
              min={min}
              max={max}
              value={s.layout[key as keyof Layout] as number}
              onChange={(e) =>
                s.updateLayout({ [key]: Number(e.target.value) })
              }
            />
            <span>{s.layout[key as keyof Layout]}px</span>
          </label>
        ))}
        <div className="save-layout">
          <input
            aria-label="Workspace name"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button disabled={!name.trim()} onClick={() => s.saveLayout(name)}>
            Save layout
          </button>
          <button onClick={s.resetLayout}>Reset workspace</button>
        </div>
        {s.savedLayouts.map((l) => (
          <div className="saved-layout" key={l.id}>
            <span>{l.name}</span>
            <button onClick={() => s.loadLayout(l.id)}>Load</button>
            <button
              aria-label={`Delete layout ${l.name}`}
              onClick={() => s.deleteLayout(l.id)}
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
      <div className="settings-group">
        <h4>Simulation preferences</h4>
        <label className="layout-slider">
          Live update interval
          <Select
            label="Live update interval"
            value={s.liveInterval}
            onChange={(v) => s.set({ liveInterval: Number(v) })}
          >
            <option value="350">Fast · 350 ms / trade</option>
            <option value="650">Normal · 650 ms / trade</option>
            <option value="1500">Slow · 1.5 s / trade</option>
          </Select>
        </label>
        <p>
          Live mode reveals individual simulated trades. Replay advances
          completed one-minute candles. Refresh always pauses the market.
        </p>
        <button className="danger-outline" onClick={() => setConfirm(!confirm)}>
          Reset Demo Data
        </button>
        {confirm && (
          <div className="reset-confirm">
            <p>
              This clears your local paper account, sample session, alerts and
              workspace layouts.
            </p>
            <button
              className="sell-button"
              onClick={() => {
                s.resetDemo();
                setConfirm(false);
              }}
            >
              Confirm demo reset
            </button>
            <button onClick={() => setConfirm(false)}>Keep my data</button>
          </div>
        )}
      </div>
    </>
  );
}
export function NotificationCenter() {
  const s = useMarket(),
    [tab, setTab] = useState("Alerts"),
    [type, setType] = useState<AlertRule["type"]>("price"),
    [symbol, setSymbol] = useState(s.symbol),
    [threshold, setThreshold] = useState(
      String(currentCandles(s).at(-1)!.close),
    ),
    [direction, setDirection] = useState<"above" | "below">("above"),
    [level, setLevel] = useState<"call" | "flip" | "put">("flip");
  const instrument = instruments.find((i) => i.symbol === symbol)!,
    units =
      type === "volume"
        ? "× recent average"
        : type === "imbalance"
          ? "% absolute delta"
          : type === "liquidity"
            ? "% depth change"
            : "Price";
  return (
    <div className="notification-center">
      <div className="tab-row">
        {["Alerts", "Activity"].map((t) => (
          <button
            className={tab === t ? "active" : ""}
            key={t}
            onClick={() => {
              setTab(t);
              if (t === "Activity") s.readNotifications();
            }}
          >
            {t}
            {t === "Activity" && ` (${s.notifications.length})`}
          </button>
        ))}
      </div>
      {tab === "Alerts" ? (
        <>
          <form
            className="alert-form"
            onSubmit={(e) => {
              e.preventDefault();
              s.addAlert({
                symbol,
                type,
                threshold:
                  type === "gamma"
                    ? levels(instrument, undefined, s.expiry)[level]
                    : Number(threshold),
                direction,
                level,
                enabled: true,
              });
            }}
          >
            <div className="alert-form-row">
              <Select
                label="Alert instrument"
                value={symbol}
                onChange={setSymbol}
              >
                {instruments.map((i) => (
                  <option key={i.symbol}>{i.symbol}</option>
                ))}
              </Select>
              <Select
                label="Alert condition"
                value={type}
                onChange={(v) => {
                  setType(v as AlertRule["type"]);
                  setThreshold(
                    v === "price"
                      ? String(currentCandles(s, symbol).at(-1)!.close)
                      : v === "volume"
                        ? "1.5"
                        : v === "imbalance"
                          ? "30"
                          : "15",
                  );
                }}
              >
                <option value="price">Price crossing</option>
                <option value="gamma" disabled={!instrument.options}>
                  Gamma level crossing
                  {!instrument.options ? " · unavailable" : ""}
                </option>
                <option value="volume">Unusual volume</option>
                <option value="imbalance">Order flow imbalance</option>
                <option value="liquidity">Liquidity change</option>
              </Select>
            </div>
            <div className="alert-form-row">
              {type === "gamma" ? (
                <Select
                  label="Gamma alert level"
                  value={level}
                  onChange={(v) => setLevel(v as typeof level)}
                >
                  <option value="call">Call Wall</option>
                  <option value="flip">Gamma Flip</option>
                  <option value="put">Put Wall</option>
                </Select>
              ) : (
                <label className="alert-threshold">
                  {units}
                  <input
                    required
                    aria-label="Alert threshold"
                    type="number"
                    min="0.01"
                    step="any"
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                  />
                </label>
              )}
              {(type === "price" || type === "gamma") && (
                <Select
                  label="Crossing direction"
                  value={direction}
                  onChange={(v) => setDirection(v as typeof direction)}
                >
                  <option value="above">Cross above</option>
                  <option value="below">Cross below</option>
                </Select>
              )}
              <button
                className="outline-accent"
                disabled={type === "gamma" && !instrument.options}
              >
                Create alert
              </button>
            </div>
          </form>
          <div className="alerts-list">
            {!s.alerts.length && (
              <div className="empty-state">
                <Bell size={23} />
                <b>Create your first market alert.</b>
                <small>
                  Alerts evaluate when live or replay prices advance.
                </small>
              </div>
            )}
            {s.alerts.map((a) => (
              <div className="alert-row" key={a.id}>
                <Toggle
                  label={`${a.symbol} · ${a.type}`}
                  checked={a.enabled}
                  onChange={() => s.updateAlert(a.id, !a.enabled)}
                />
                <span>
                  {a.type === "gamma"
                    ? a.level
                    : `${a.threshold}${a.type === "volume" ? "×" : a.type === "price" ? "" : "%"}`}{" "}
                  {(a.type === "price" || a.type === "gamma") && a.direction}
                  <small>
                    {a.lastTriggered ? "Triggered this session" : "Watching"}
                    {a.sample ? " · sample" : ""}
                  </small>
                </span>
                <button
                  aria-label={`Delete ${a.symbol} ${a.type} alert`}
                  onClick={() => s.deleteAlert(a.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <button className="read-notifications" onClick={s.readNotifications}>
            Mark all read
          </button>
          {s.notifications.length ? (
            s.notifications.map((n) => (
              <div className="activity-item" key={n.id}>
                <Bell
                  size={16}
                  className={n.kind === "alert" ? "gold" : "cyan"}
                />
                <div>
                  <b>{n.message}</b>
                  <p>
                    {timeLabel(n.time)} UTC ·{" "}
                    {n.sample ? "Sample account" : "Paper account"} · {n.kind}
                  </p>
                </div>
                {!n.read && <span className="live-dot" />}
              </div>
            ))
          ) : (
            <div className="empty-state">
              No activity yet. Run the market or place a paper order.
            </div>
          )}
        </>
      )}
    </div>
  );
}
export function AccountSummary() {
  const s = useMarket(),
    totals = accountTotals(s);
  return (
    <div className="account-totals">
      <Metric label="Balance" value={`$${fmt(totals.balance)}`} />
      <Metric label="Equity" value={`$${fmt(totals.equity)}`} tone="cyan" />
      <Metric
        label="Open P&L"
        value={`$${fmt(totals.unrealized)}`}
        tone={totals.unrealized >= 0 ? "positive" : "negative"}
      />
    </div>
  );
}
export function layoutStyle(layout: Layout): CSSProperties {
  return {
    "--watch-width": `${layout.watchWidth}px`,
    "--side-width": `${layout.sideWidth}px`,
    "--journal-height": `${layout.journalHeight}px`,
  } as CSSProperties;
}
