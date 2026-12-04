# Market Fusion — client demo

Frontend-only trading prototype with six workspaces, deterministic simulated data, live ticks, historical replay, paper execution, alerts, saved layouts and a guided client walkthrough. No API keys, paid services, real accounts or external backend are required. Fonts and assets are local.

```sh
npm install
npm run dev
```

Open http://127.0.0.1:5173. Requires Node.js 22.12+; verified with Node 24.

```sh
npm run build       # TypeScript and static production output in dist/
npm run preview     # Production preview on localhost:4173
npm run lint
npm test
npm run test:e2e    # Browser workflows and twelve screenshots
npm run test:production # Built app, static subdirectory and local assets
```

Browser tests use installed Chrome. Alternatively run `npx playwright install chromium` and set `PLAYWRIGHT_CHANNEL=chromium`. Hash routes (`#liquidity`, `#gamma-options`, etc.) and relative assets support static hosting and subdirectories without server routing rules. No publishing or deployment was performed as part of this task.

## Client walkthrough

Click **Start Guided Demo** to begin immediate market movement in an **isolated sample account**. Eleven steps cover Terminal → instruments → gamma levels → options → liquidity → footprint → profile/DOM → protected paper entry → actual target and stop exits → replay → journal/performance. Tips can be hidden and the client can freely explore. **Exit demo** restores the original paper orders, positions, journal and realized P&L; **Restart** resets the sample without overwriting that backup. Labeled sample history remains available in the journal's **Sample History** tab.

For independent exploration, choose **Simulated Live**, **Historical Replay** or **Paused**. Global controls provide resume and market reset; Intelligence adds replay date, timeline, speed and stepping. The initial session opens at midday rather than its endpoint. Refresh always pauses the stream.

## Simulation and execution rules

- Every screen shares the instrument, session, cursor and partial candle. Live mode reveals individual trades; replay reveals completed one-minute candles. Other timeframes aggregate the same trades. ES/MES and NQ/MNQ share their underlying paths; other instruments have distinct deterministic movements. Tick sizes and contract multipliers govern prices and P&L. SPX is an index and cannot be paper traded; YM options analytics are unavailable.
- Synthetic sessions start March 16–18, 2026 at 09:00 UTC. One application-level timer drives all pages. Live simulation continues beyond the historical 14:29 endpoint.
- Market orders fill at the current simulated price. Marketable limit/stop orders fill at that price; resting orders and protective exits evaluate on subsequent live trades or replay closes. Limits preserve their requested price and record a separate fill price. GTC orders remain until filled or cancelled. Positions support averaging, reduction, reversal and flattening. A protective exit removes the position and its other protection. Reduce-only orders revalidate at execution; post-only orders must initially rest away from market.
- Balance is $100,000 plus realized P&L; equity also includes marked open P&L. P&L = `(exit − average entry) × signed contracts × multiplier`. Risk = `abs(entry − stop) × quantity × multiplier`; reward uses target distance. Position sizing rounds down within the budget. Invalid prices, quantities and incorrectly sided brackets are rejected.
- GEX = `(call OI − put OI) × modeled gamma × multiplier × spot² × 0.01`. OI is seeded by strike/expiry. Call/put walls maximize the corresponding OI; gamma flip interpolates the negative-to-positive GEX crossing and rounds to a valid tick. Expiry is shared across the app. This is an illustrative model, not proprietary MenthorQ analytics. IV rank and calendar entries are labeled sample fixtures.
- Evolving heatmap bands and exact-tick DOM use the same depth function; heatmap buckets sum those quantities. Bubble area scales with executed volume. Footprints use a shared tick grid, separate bid/ask columns, diagonal and stacked imbalances, filters and exact-tick resolution. Absorption/exhaustion markers are illustrative candidates.
- Profiles sum executed volume. A contiguous 70% value area expands around POC; anchors start at a selectable candle. TPO letters represent actually visited 30-minute auction periods.

## Local controls

The bell opens functional alerts and activity. Price/gamma crossings, unusual volume, absolute delta imbalance and liquidity changes evaluate only when the stream advances, once per rule per candle. Volume uses the previous 20 bars; liquidity compares near-book totals. Users can create, enable, disable and delete alerts. Sample alerts are isolated from private alerts.

Drag dividers or use their arrow keys to resize major panels. **Panels** collapses optional sections; **Workspace** saves, loads, deletes and resets named layouts. Charts support fullscreen (Escape to exit), zoom/pan/crosshair, indicators and horizontal level drawings. **Ctrl/Cmd+K** opens search.

Orders, positions, journal, alerts, sample history and preferences persist in browser localStorage (`market-fusion-v1`). Settings supports JSON export and separately confirmed account/demo resets.

## Verification and limits

Twelve actual captures are in [screenshots/](screenshots/), covering all six screens at **1920×1080** and **1440×900**. Playwright generates its HTML report in `playwright-report/`. Tests cover the complete trade/journal workflow, stop and target exits, shared live state, alerts, layouts, guided isolation/restart, persistence, chart zoom/pan, filters and static hash routes.

Verified: **39 unit/integration tests, 15 browser tests, ESLint, TypeScript and production build pass**. The production smoke check also passes under `/client-demo/`, including all six routes, local fonts/assets, guided live movement and account restoration, with no external requests or browser errors.

Execution omits commissions, queues, a separate slippage model and partial fills. Stops fill at the observed tick/close, rather than guaranteeing the stop level. Replay uses closes; intrabar excursions do not execute orders in replay. Seeking/resetting market time does not rewind account executions. Exchange calendars, session expiry and production risk controls are not modeled. Storage is browser-local, with no cloud sync. Drawing tools support horizontal levels. Layouts target desktop rather than phones.

Real feeds, broker execution, authentication, cloud accounts and exchange-grade pricing/matching require future production integrations. Scenarios and alerts are illustrative, not verified forecasts.

The existing React/TypeScript/Vite architecture is retained. Shared modules cover market data, Zustand state/execution, charts, workspaces, footprints and controls; `client-demo.css` contains the completion styling. TradingView attribution is preserved. Font and chart licenses ship in [public/licenses/](public/licenses/).
