import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Bell,
  ChartCandlestick,
  Check,
  Command,
  Download,
  Grid2X2,
  Layers,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import { useMarket } from "./store";
import type { Screen } from "./store";
import {
  compact,
  fmt,
  instruments,
  optionsChain,
  marketCandles,
} from "./market";
import {
  GammaOptions,
  Intelligence,
  Liquidity,
  OrderFlow,
  ProfileDom,
  Terminal,
} from "./screens";
import { InfoTip, Metric, Select, Toggle, Watchlist } from "./ui";
import {
  AccountSummary,
  GuidedDemo,
  MarketControls,
  NotificationCenter,
  ResizeHandle,
  WorkspacePreferences,
  layoutStyle,
} from "./controls";
const screens: { name: Screen; icon: typeof TrendingUp }[] = [
  { name: "Terminal", icon: TrendingUp },
  { name: "Gamma & Options", icon: Layers },
  { name: "Liquidity", icon: ChartCandlestick },
  { name: "Order Flow", icon: Grid2X2 },
  { name: "Profile & DOM", icon: BarChart3 },
  { name: "Intelligence", icon: Sparkles },
];
export default function App() {
  const routeReady = useRef(false);
  const s = useMarket(),
    [modal, setModal] = useState<
      "search" | "settings" | "notifications" | "user" | null
    >(null),
    [query, setQuery] = useState(""),
    [resetConfirm, setResetConfirm] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null),
    instrument = instruments.find((i) => i.symbol === s.symbol)!;
  const candles = useMemo(
    () => marketCandles(s.symbol, s.day, s.cursor, s.liveTick),
    [s.symbol, s.day, s.cursor, s.liveTick],
  );
  const last = candles.at(-1)!,
    first = candles[0],
    change = last.close - first.open,
    chain = useMemo(
      () => optionsChain(instrument, last.close, s.expiry),
      [instrument, last.close, s.expiry],
    );
  useEffect(() => {
    const readRoute = () => {
      const route = window.location.hash.slice(1);
      const found = screens.find(
        (item) => item.name.toLowerCase().replace(/[^a-z]+/g, "-") === route,
      );
      if (found)
        useMarket
          .getState()
          .set({ screen: found.name, chartFullscreen: false });
    };
    readRoute();
    window.addEventListener("hashchange", readRoute);
    return () => window.removeEventListener("hashchange", readRoute);
  }, []);
  useEffect(() => {
    if (!routeReady.current) {
      routeReady.current = true;
      return;
    }
    const hash = s.screen.toLowerCase().replace(/[^a-z]+/g, "-");
    if (window.location.hash !== `#${hash}`)
      window.history.replaceState(null, "", `#${hash}`);
  }, [s.screen]);
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>(".modal");
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !dialog) return;
      const controls = [
        ...dialog.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
        ),
      ];
      const first = controls[0],
        last = controls.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    if (modal !== "search")
      dialog?.querySelector<HTMLElement>("button")?.focus();
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      previous?.focus();
    };
  }, [modal]);
  useEffect(() => {
    if (!s.playing) return;
    const timer = setInterval(
      () => {
        const state = useMarket.getState();
        if (state.mode === "live") state.advanceLive();
        else state.advance();
      },
      s.mode === "live" ? s.liveInterval : 1000 / s.speed,
    );
    return () => clearInterval(timer);
  }, [s.playing, s.speed, s.mode, s.liveInterval]);
  useEffect(() => {
    if (!s.notice) return;
    const t = setTimeout(() => s.set({ notice: "" }), 4500);
    return () => clearTimeout(t);
  }, [s.notice]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setModal("search");
      }
      if (e.key === "Escape") {
        setModal(null);
        useMarket.getState().set({ chartFullscreen: false });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  useEffect(() => {
    if (modal === "search") inputRef.current?.focus();
  }, [modal]);
  const exportData = () => {
    const { orders, journal, positions } = useMarket.getState();
    const blob = new Blob(
        [
          JSON.stringify(
            {
              version: 1,
              source: "Market Fusion simulated local account",
              orders,
              journal,
              positions,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
      url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = "market-fusion-paper-account.json";
    a.click();
    URL.revokeObjectURL(url);
    s.set({ notice: "Paper account exported" });
  };
  const props = { instrument, candles };
  return (
    <div
      className={`app ${s.compact ? "compact-density" : ""} ${s.guideStep !== null ? "guide-running" : ""}`}
      style={layoutStyle(s.layout)}
    >
      <header className="app-header">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            s.set({ screen: "Terminal" });
          }}
          aria-label="Market Fusion home"
        >
          <span className="brand-mark">
            <i />
            <i />
            <i />
          </span>
          <span>Market Fusion</span>
        </a>
        <span className="demo-badge">DEMO · SIMULATED DATA</span>
        <span className="header-divider" />
        <nav aria-label="Workspaces">
          {screens.map((item) => (
            <button
              key={item.name}
              onClick={() => s.set({ screen: item.name })}
              className={s.screen === item.name ? "active" : ""}
            >
              <item.icon size={19} />
              <span>{item.name}</span>
            </button>
          ))}
        </nav>
        <div className="header-actions">
          <button
            title="Search instruments (Ctrl+K)"
            aria-label="Search instruments"
            onClick={() => setModal("search")}
          >
            <Search size={19} />
          </button>
          <button
            aria-label="Notifications"
            onClick={() => setModal("notifications")}
            className="notification-button"
          >
            <Bell size={19} />
            {s.notifications.some((n) => !n.read) && <i />}
          </button>
          <button aria-label="Settings" onClick={() => setModal("settings")}>
            <Settings size={19} />
          </button>
          <button
            aria-label="User preferences"
            className="avatar"
            onClick={() => setModal("user")}
          >
            <User size={17} />
          </button>
        </div>
      </header>
      <MarketControls openSettings={() => setModal("settings")} />
      <GuidedDemo />
      <div
        className={`app-layout ${s.screen === "Terminal" ? "with-watchlist" : ""}`}
      >
        {s.screen === "Terminal" && s.layout.watchlist && (
          <>
            <Watchlist />
            <ResizeHandle field="watchWidth" />
          </>
        )}
        <main className="workspace">
          <section className="instrument-bar">
            <div className="instrument-picker">
              <b>{instrument.symbol}</b>
              <Select value={s.symbol} label="Instrument" onChange={s.select}>
                {instruments.map((i) => (
                  <option key={i.symbol} value={i.symbol}>
                    {i.name}
                  </option>
                ))}
              </Select>
            </div>
            <strong
              className={`instrument-price ${change >= 0 ? "positive" : "negative"}`}
            >
              {fmt(last.close)}
            </strong>
            <strong
              className={`price-change ${change >= 0 ? "positive" : "negative"}`}
            >
              {change >= 0 ? "+" : ""}
              {fmt(change)} ({change >= 0 ? "+" : ""}
              {((change / first.open) * 100).toFixed(2)}%)
            </strong>
            <div className="quote-details">
              <span>
                O <b>{fmt(first.open)}</b>
              </span>
              <span>
                H <b>{fmt(Math.max(...candles.map((c) => c.high)))}</b>
              </span>
              <span>
                L <b>{fmt(Math.min(...candles.map((c) => c.low)))}</b>
              </span>
              <span>
                V{" "}
                <b>{compact(candles.reduce((sum, c) => sum + c.volume, 0))}</b>
              </span>
            </div>
            <div className="instrument-metrics">
              <div>
                <span>
                  IV{" "}
                  <InfoTip text="Synthetic at-the-money implied volatility" />
                </span>
                <strong>{chain.length ? chain[6].iv.toFixed(1) : "N/A"}</strong>
              </div>
              <div>
                <span title="Illustrative volatility rank fixture, not live analytics">
                  IV Rank · sample
                </span>
                <strong>{chain.length ? "42%" : "N/A"}</strong>
              </div>
              <div>
                <span>Model Net Gamma</span>
                <strong
                  className={
                    chain.reduce((sum, c) => sum + c.gex, 0) >= 0
                      ? "positive"
                      : "negative"
                  }
                >
                  {chain.length
                    ? compact(chain.reduce((sum, c) => sum + c.gex, 0))
                    : "N/A"}
                </strong>
              </div>
            </div>
          </section>
          <div className="screen-content">
            {s.screen === "Terminal" ? (
              <Terminal {...props} />
            ) : s.screen === "Gamma & Options" ? (
              <GammaOptions key={s.symbol} {...props} />
            ) : s.screen === "Liquidity" ? (
              <Liquidity {...props} />
            ) : s.screen === "Order Flow" ? (
              <OrderFlow {...props} />
            ) : s.screen === "Profile & DOM" ? (
              <ProfileDom {...props} />
            ) : (
              <Intelligence key={s.symbol} {...props} />
            )}
          </div>
        </main>
      </div>
      <footer className="status-bar">
        <span>
          <i className="live-dot" /> All systems operational{" "}
          <span className="status-separator">|</span> Local simulation
        </span>
        <span>
          <ShieldCheck size={11} /> Paper environment · No real money{" "}
          <span className="status-separator">|</span>{" "}
          {s.mode === "live"
            ? "SIMULATED LIVE"
            : s.mode === "replay"
              ? s.playing
                ? "REPLAY RUNNING"
                : "REPLAY READY"
              : "MARKET PAUSED"}{" "}
          ·{" "}
          {new Date(last.trades.at(-1)!.time * 1000)
            .toISOString()
            .slice(11, 19)}{" "}
          UTC
        </span>
        <span>
          MARKET FUSION <b>v1.0</b>
        </span>
      </footer>
      {s.notice && (
        <div className="toast" role="status">
          <Check size={17} />
          {s.notice}
          <button
            aria-label="Dismiss notification"
            onClick={() => s.set({ notice: "" })}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={modal}
          >
            <div className="modal-heading">
              <h2>
                {modal === "search"
                  ? "Find an instrument"
                  : modal === "settings"
                    ? "Workspace settings"
                    : modal === "notifications"
                      ? "Activity center"
                      : "Paper account"}
              </h2>
              <button aria-label="Close dialog" onClick={() => setModal(null)}>
                <X size={19} />
              </button>
            </div>
            {modal === "search" ? (
              <>
                <div className="command-search">
                  <Search size={19} />
                  <input
                    ref={inputRef}
                    placeholder="Search symbol or instrument name…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <kbd>ESC</kbd>
                </div>
                <div className="search-results">
                  {instruments
                    .filter((i) =>
                      `${i.symbol} ${i.name}`
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((i) => (
                      <button
                        key={i.symbol}
                        onClick={() => {
                          s.select(i.symbol);
                          setModal(null);
                          setQuery("");
                        }}
                      >
                        <b>{i.symbol}</b>
                        <span>{i.name}</span>
                        <strong className="positive">
                          {fmt(
                            marketCandles(
                              i.symbol,
                              s.day,
                              s.cursor,
                              s.liveTick,
                            ).at(-1)!.close,
                          )}
                        </strong>
                        <span className="badge">
                          {i.symbol === "SPX" ? "INDEX" : "FUTURES"}
                        </span>
                      </button>
                    ))}
                </div>
                <div className="modal-footnote">
                  <Command size={13} /> K to open search · All prices simulated
                </div>
              </>
            ) : modal === "settings" ? (
              <>
                <div className="settings-group">
                  <h4>Chart preferences</h4>
                  <Toggle
                    label="Show crosshair"
                    checked={s.crosshair}
                    onChange={() => s.set({ crosshair: !s.crosshair })}
                  />
                  <Toggle
                    label="Volume pane"
                    checked={s.volume}
                    onChange={() => s.set({ volume: !s.volume })}
                  />
                  <Toggle
                    label="Cumulative delta pane"
                    checked={s.cvd}
                    onChange={() => s.set({ cvd: !s.cvd })}
                  />
                  <Toggle
                    label="Compact table density"
                    checked={s.compact}
                    onChange={() => s.set({ compact: !s.compact })}
                  />
                </div>
                <WorkspacePreferences />
                <div className="settings-group">
                  <h4>Local account data</h4>
                  <p>
                    Orders, positions, journal entries, and chart preferences
                    are saved in this browser.
                  </p>
                  <button onClick={exportData}>
                    <Download size={15} /> Export paper account
                  </button>
                  <button
                    className="danger-outline"
                    onClick={() => setResetConfirm(!resetConfirm)}
                  >
                    Reset paper account
                  </button>
                  {resetConfirm && (
                    <div className="reset-confirm">
                      <p>
                        Clear all local orders, positions, journal entries, and
                        realized P&amp;L?
                      </p>
                      <button
                        className="sell-button"
                        onClick={() => {
                          s.reset();
                          setResetConfirm(false);
                        }}
                      >
                        Clear local account
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : modal === "notifications" ? (
              <NotificationCenter />
            ) : (
              <>
                <div className="account-intro">
                  <div className="avatar">
                    <User size={27} />
                  </div>
                  <div>
                    <h3>Demo Trader</h3>
                    <p>Professional workspace · Local profile</p>
                  </div>
                  <span className="badge cyan">
                    {s.accountMode.toUpperCase()}
                  </span>
                </div>
                <AccountSummary />
                <Metric label="Environment" value="Simulated" tone="cyan" />
                <Metric label="Open positions" value={s.positions.length} />
                <Metric label="Realized P&L" value={`$${fmt(s.realized)}`} />
                <Metric
                  label="Saved journal entries"
                  value={s.journal.length}
                />
                <button className="export-account" onClick={exportData}>
                  <Download size={16} /> Export local account
                </button>
                <div className="modal-footnote">
                  No sign-in or subscription required. Preferences stay on this
                  device.
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
