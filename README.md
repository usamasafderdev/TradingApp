# Market Fusion

Local trading platform demonstration with six workspaces, shared deterministic market data, paper execution, and historical replay. Optimized for 1920×1080 and 1440×900 desktops.

```sh
npm install
npm run dev
```

Open http://127.0.0.1:5173. Requires Node.js 22.12+ (verified with Node 24).

```sh
npm run build       # TypeScript checking and production output in dist/
npm run lint        # ESLint
npm test            # Engine and execution unit tests
npm run test:e2e    # Browser interactions and 12 screenshots
```

Browser tests use installed Google Chrome by default. Alternatively run `npx playwright install chromium` and set `PLAYWRIGHT_CHANNEL=chromium` before testing. Captures are written to [screenshots/](screenshots/); the HTML test report is in `playwright-report/`.

## Workspaces

- **Terminal:** searchable watchlist, candlesticks, time aggregation, zoom/pan/crosshair, horizontal drawings, gamma and option levels, VWAP, volume/CVD panes, paper orders and positions.
- **Gamma & Options:** modeled GEX, selectable strikes, expiration and call/put filters, open interest/Greeks views, reaction zones, chart preview, illustrative options flow.
- **Liquidity:** canvas heatmap generated from seeded order book snapshots, candlesticks, directional trade bubbles, intensity/size/layer controls, hover inspection.
- **Order Flow:** bid × ask footprints aggregated from underlying trades, clusters, delta, tape, imbalance threshold and volume filters, level inspection and history navigation.
- **Profile & DOM:** trade-derived volume profiles and 70% volume area, session/second-half anchored profiles, TPO letters, market depth, tape, ladder limit orders and position controls.
- **Intelligence:** selectable hypothetical scenarios, chart-based entry/stop/target planning, contract risk and position sizing, sample calendar, replay, journal and account performance.

## Simulation and execution

`src/market.ts` generates one-minute sessions for ES, NQ, YM, RTY, MES, MNQ, GC, CL and SPX. All views share the instrument, session, timeframe and replay cursor. Candles, footprints, profiles and buy/sell volume reconcile to the same individual trades. Futures prices respect tick sizes; P&L uses each contract's multiplier. SPX is an index and cannot be paper traded. YM options analytics are explicitly unavailable.

Sessions cover March 16–18, 2026, 09:00–14:29 **UTC**, independent of the computer's timezone. These are synthetic demonstration sessions, not historical exchange data. Replay Play restarts from the beginning at session end; stepping and timeline scrubbing select the shared market state. Prices remain paused until replay advances.

Market orders fill at the current simulated close. Marketable limit/stop orders fill at that close; resting orders are checked against subsequent replay closes. This simplified model does not model intrabar fills, queues, commissions, slippage or partial executions. Brackets apply position-level stop/target protection; the first triggered exit flattens the position. Reversals realize the closed portion and open the residual at the execution price. Moving the replay cursor does not undo account executions; reset the paper account for an independent replay.

Risk/reward is `abs(target-entry) / abs(entry-stop)`. Dollar risk is `abs(entry-stop) × multiplier × quantity`. Budget sizing rounds down. For the ES example 6,051.25 / 6,028 / 6,080, risk is **$1,162.50**, reward **$1,437.50**, and R:R **1.24**. The inconsistent R:R in the reference was corrected.

Options use a transparent illustrative gamma shape and seeded OI. GEX = `(call OI − put OI) × gamma × multiplier × spot² × 0.01`. They do not reproduce proprietary analytics. IV rank and calendar entries are labeled sample fixtures. Scenario cards express hypothetical conditions without forecast probabilities. Anchored profile uses the second half of the visible session. Absorption flags and TPO letters are illustrative.

Zustand persists paper orders, positions, journal and preferences in browser localStorage (`market-fusion-v1`). Settings support account JSON export and a confirmed local reset. Search shortcut: **Ctrl/Cmd+K**. No credentials, broker integration or paid data service is required.

## Source map and licensing

`App.tsx` owns the shell and settings, `screens.tsx` the six workspaces, `Chart.tsx` the chart/canvas layers, `ui.tsx` shared controls, `store.ts` account/replay state, and `market.ts` deterministic calculations. Custom CSS follows the supplied design system. React, Vite, Zustand and Lucide use permissive licenses. Lightweight Charts is Apache-2.0; its built-in TradingView attribution is preserved. Font families fall back to system sans-serif when Google Fonts is unavailable.

No Git commits, pushes or deployment were performed.

## Verified checks

TypeScript/production build and ESLint pass. **18 unit tests and 6 browser tests pass.** The unit suite covers deterministic data, tick sizes, trade/volume/footprint reconciliation, aggregation, value area, snapshots, risk, and paper fills/reductions/reversals/cancellation/protection. Browser checks cover all six workspaces at both target resolutions, all instruments, a single-candle replay, layers, drawings, filters, execution, persistence, planning, search, settings and heatmap inspection. The screenshot suite captures every workspace at both sizes and checks for overflow and browser errors.
