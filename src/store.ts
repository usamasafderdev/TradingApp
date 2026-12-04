import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  book,
  instruments,
  levels,
  marketCandles,
  roundTick,
  session,
} from "./market";
export type Screen =
  | "Terminal"
  | "Gamma & Options"
  | "Liquidity"
  | "Order Flow"
  | "Profile & DOM"
  | "Intelligence";
export type Order = {
  id: string;
  symbol: string;
  side: "Buy" | "Sell";
  qty: number;
  price: number;
  type: "Market" | "Limit" | "Stop";
  status: "Working" | "Filled" | "Cancelled";
  stop?: number;
  target?: number;
  fillPrice?: number;
  reduceOnly?: boolean;
  postOnly?: boolean;
};
export type Position = {
  symbol: string;
  qty: number;
  avg: number;
  stop?: number;
  target?: number;
};
export type Journal = {
  id: string;
  date: string;
  symbol: string;
  direction: string;
  entry: number;
  exit: number;
  qty: number;
  pnl: number;
  note: string;
  sample?: boolean;
};
export type Account = {
  orders: Order[];
  positions: Position[];
  journal: Journal[];
  realized: number;
};
export type Layout = {
  watchlist: boolean;
  trading: boolean;
  overview: boolean;
  journal: boolean;
  watchWidth: number;
  sideWidth: number;
  journalHeight: number;
};
export const defaultLayout: Layout = {
  watchlist: true,
  trading: true,
  overview: true,
  journal: true,
  watchWidth: 204,
  sideWidth: 280,
  journalHeight: 200,
};
export type AlertRule = {
  id: string;
  symbol: string;
  type: "price" | "gamma" | "volume" | "imbalance" | "liquidity";
  threshold: number;
  direction: "above" | "below";
  level: "call" | "flip" | "put";
  enabled: boolean;
  lastTriggered?: number;
  sample?: boolean;
};
export type Notification = {
  id: string;
  message: string;
  time: number;
  read: boolean;
  kind: "alert" | "order";
  sample?: boolean;
};
export type MarketMode = "paused" | "live" | "replay";
type State = Account & {
  screen: Screen;
  symbol: string;
  timeframe: number;
  cursor: number;
  day: number;
  liveTick: number;
  mode: MarketMode;
  resumeMode: "live" | "replay";
  playing: boolean;
  speed: number;
  liveInterval: number;
  expiry: number;
  gamma: boolean;
  walls: boolean;
  showVwap: boolean;
  volume: boolean;
  cvd: boolean;
  crosshair: boolean;
  compact: boolean;
  chartFullscreen: boolean;
  chartReset: number;
  layout: Layout;
  savedLayouts: { id: string; name: string; layout: Layout }[];
  alerts: AlertRule[];
  notifications: Notification[];
  accountMode: "paper" | "sample";
  paperBackup: Account | null;
  sampleAccount: Account;
  guideStep: number | null;
  notice: string;
  set: (data: Partial<State>) => void;
  select: (symbol: string) => void;
  place: (order: Omit<Order, "id" | "status" | "symbol">) => void;
  cancel: (id: string) => void;
  close: (symbol: string, reason?: string) => void;
  advance: () => void;
  advanceLive: () => void;
  seek: (cursor: number, day?: number) => void;
  setMode: (mode: MarketMode) => void;
  addNote: (note: string) => void;
  reset: () => void;
  resetDemo: () => void;
  protect: (
    symbol: string,
    stop: number | undefined,
    target: number | undefined,
  ) => void;
  addAlert: (input: Omit<AlertRule, "id" | "lastTriggered">) => void;
  updateAlert: (id: string, enabled: boolean) => void;
  deleteAlert: (id: string) => void;
  readNotifications: () => void;
  updateLayout: (data: Partial<Layout>) => void;
  saveLayout: (name: string) => void;
  loadLayout: (id: string) => void;
  deleteLayout: (id: string) => void;
  resetLayout: () => void;
  startGuide: () => void;
  nextGuide: () => void;
  exitGuide: () => void;
};
const uid = () => globalThis.crypto.randomUUID();
const emptyAccount = (): Account => ({
  orders: [],
  positions: [],
  journal: [],
  realized: 0,
});
const account = (s: Account): Account => ({
  orders: s.orders,
  positions: s.positions,
  journal: s.journal,
  realized: s.realized,
});
export const currentCandles = (
  s: Pick<State, "symbol" | "day" | "cursor" | "liveTick">,
  symbol = s.symbol,
) => marketCandles(symbol, s.day, s.cursor, s.liveTick);
export const currentPrice = (
  s: Pick<State, "symbol" | "day" | "cursor" | "liveTick">,
  symbol = s.symbol,
) => currentCandles(s, symbol).at(-1)!.close;
export function accountTotals(
  s: Pick<
    State,
    "positions" | "realized" | "symbol" | "day" | "cursor" | "liveTick"
  >,
) {
  const unrealized = s.positions.reduce(
    (sum, p) =>
      sum +
      (currentPrice(s, p.symbol) - p.avg) *
        p.qty *
        instruments.find((i) => i.symbol === p.symbol)!.multiplier,
    0,
  );
  return {
    balance: 100000 + s.realized,
    equity: 100000 + s.realized + unrealized,
    unrealized,
  };
}
function sampleHistory(): Account {
  const data = session("ES");
  const journal = [
    [55, 79, 1],
    [135, 153, -1],
    [210, 243, 1],
  ].map(([a, b, sign], index): Journal => ({
    id: `sample-${index}`,
    date: "2026-03-16",
    symbol: "ES",
    direction: sign > 0 ? "Long" : "Short",
    entry: data[a].close,
    exit: data[b].close,
    qty: 1,
    pnl: (data[b].close - data[a].close) * sign * 50,
    note: [
      "Sample: continuation from support; reviewed target execution.",
      "Sample: short rotation after rejection.",
      "Sample: recovery trade with defined risk.",
    ][index],
    sample: true,
  }));
  return {
    ...emptyAccount(),
    journal,
    realized: journal.reduce((s, e) => s + e.pnl, 0),
  };
}
export const useMarket = create<State>()(
  persist(
    (set, get) => ({
      ...emptyAccount(),
      screen: "Terminal",
      symbol: "ES",
      timeframe: 5,
      cursor: 180,
      day: 0,
      liveTick: 13,
      mode: "paused",
      resumeMode: "live",
      playing: false,
      speed: 5,
      liveInterval: 650,
      expiry: 0,
      gamma: true,
      walls: true,
      showVwap: false,
      volume: true,
      cvd: true,
      crosshair: true,
      compact: false,
      chartFullscreen: false,
      chartReset: 0,
      layout: { ...defaultLayout },
      savedLayouts: [],
      alerts: [],
      notifications: [],
      accountMode: "paper",
      paperBackup: null,
      sampleAccount: sampleHistory(),
      guideStep: null,
      notice: "",
      set: (data) => set(data),
      select: (symbol) => {
        if (instruments.some((i) => i.symbol === symbol))
          set({
            symbol,
            notice: `${symbol} workspace loaded`,
            chartFullscreen: false,
          });
      },
      place: (input) => {
        const s = get(),
          instrument = instruments.find((i) => i.symbol === s.symbol)!;
        if (s.symbol === "SPX") {
          set({
            notice:
              "SPX is an index. Select a futures contract for paper trading.",
          });
          return;
        }
        if (
          !Number.isInteger(input.qty) ||
          input.qty < 1 ||
          input.qty > 1000 ||
          !Number.isFinite(input.price) ||
          input.price <= 0 ||
          [input.stop, input.target].some(
            (p) => p !== undefined && (!Number.isFinite(p) || p <= 0),
          )
        ) {
          set({
            notice:
              "Enter valid positive prices and a whole quantity from 1 to 1,000.",
          });
          return;
        }
        const price = currentPrice(s),
          entry =
            input.type === "Market"
              ? price
              : roundTick(input.price, instrument.tick),
          sign = input.side === "Buy" ? 1 : -1;
        const position = s.positions.find((p) => p.symbol === s.symbol);
        if (
          input.reduceOnly &&
          (!position ||
            Math.sign(position.qty) === sign ||
            input.qty > Math.abs(position.qty))
        ) {
          set({
            notice:
              "Reduce only requires an opposing quantity within the open position.",
          });
          return;
        }
        if (
          input.postOnly &&
          (input.type !== "Limit" ||
            (input.side === "Buy" ? entry >= price : entry <= price))
        ) {
          set({
            notice:
              "Post only requires a resting limit price away from the market.",
          });
          return;
        }
        if (
          (input.stop !== undefined && (input.stop - entry) * sign >= 0) ||
          (input.target !== undefined && (input.target - entry) * sign <= 0)
        ) {
          set({
            notice:
              "Bracket stop must be behind entry and target ahead of entry.",
          });
          return;
        }
        const order: Order = {
          ...input,
          price: entry,
          stop:
            input.stop === undefined
              ? undefined
              : roundTick(input.stop, instrument.tick),
          target:
            input.target === undefined
              ? undefined
              : roundTick(input.target, instrument.tick),
          symbol: s.symbol,
          id: uid(),
          status: "Working",
        };
        if (
          [order.price, order.stop, order.target].some(
            (p) => p !== undefined && p <= 0,
          ) ||
          order.stop === entry ||
          order.target === entry
        ) {
          set({
            notice: "Protection must be at least one tick away from entry.",
          });
          return;
        }
        set({
          orders: [order, ...s.orders],
          notice: eligible(order, price)
            ? "Paper order filled"
            : "Paper order working",
        });
        if (eligible(order, price)) fillOrder(order.id, price);
      },
      cancel: (id) => {
        const order = get().orders.find(
          (o) => o.id === id && o.status === "Working",
        );
        if (!order) return;
        set((s) => ({
          orders: s.orders.map((o) =>
            o.id === id ? { ...o, status: "Cancelled" } : o,
          ),
          notice: "Working order cancelled",
        }));
        notify(`${order.symbol} ${order.side} order cancelled`, "order");
      },
      close: (symbol, reason = "Manual close") => {
        const s = get(),
          p = s.positions.find((p) => p.symbol === symbol);
        if (!p) return;
        const o: Order = {
          id: uid(),
          symbol,
          side: p.qty > 0 ? "Sell" : "Buy",
          qty: Math.abs(p.qty),
          price: currentPrice(s, symbol),
          type: "Market",
          status: "Working",
        };
        set({ orders: [o, ...s.orders] });
        fillOrder(o.id, o.price, reason);
        set({ notice: `${symbol} position closed · ${reason}` });
      },
      advance: () => {
        const s = get();
        if (s.cursor >= 330) {
          set({ playing: false, mode: "paused", resumeMode: "replay" });
          return;
        }
        const previous = { ...s };
        set({ cursor: s.cursor + 1, liveTick: 13 });
        processMarket(previous);
      },
      advanceLive: () => {
        const s = get(),
          previous = { ...s };
        if (s.liveTick >= 13) set({ cursor: s.cursor + 1, liveTick: 1 });
        else set({ liveTick: s.liveTick + 1 });
        processMarket(previous);
      },
      seek: (cursor, day) =>
        set({
          chartReset: get().chartReset + 1,
          cursor: Math.max(1, Math.min(330, Math.floor(cursor))),
          day: day ?? get().day,
          liveTick: 13,
          playing: false,
          mode: "replay",
          resumeMode: "replay",
        }),
      setMode: (mode) => {
        const s = get();
        if (mode === "paused") {
          set({
            mode,
            playing: false,
            resumeMode:
              s.mode === "replay"
                ? "replay"
                : s.mode === "live"
                  ? "live"
                  : s.resumeMode,
          });
          return;
        }
        if (mode === "live") {
          set({ mode, playing: true, resumeMode: "live" });
          return;
        }
        set({
          mode,
          playing: false,
          resumeMode: "replay",
          liveTick: 13,
          cursor: Math.min(s.cursor, 330),
        });
      },
      protect: (symbol, stop, target) => {
        const s = get(),
          p = s.positions.find((p) => p.symbol === symbol),
          instrument = instruments.find((i) => i.symbol === symbol)!;
        if (!p) return;
        const price = currentPrice(s, symbol),
          sign = Math.sign(p.qty);
        if (
          [stop, target].some(
            (v) => v !== undefined && (!Number.isFinite(v) || v <= 0),
          ) ||
          (stop !== undefined && (stop - price) * sign >= 0) ||
          (target !== undefined && (target - price) * sign <= 0)
        ) {
          set({
            notice:
              "Stop must be behind the current price and target ahead of it.",
          });
          return;
        }
        set({
          positions: s.positions.map((p) =>
            p.symbol === symbol
              ? {
                  ...p,
                  stop:
                    stop === undefined
                      ? undefined
                      : roundTick(stop, instrument.tick),
                  target:
                    target === undefined
                      ? undefined
                      : roundTick(target, instrument.tick),
                }
              : p,
          ),
          notice: "Position protection updated",
        });
      },
      addNote: (note) => {
        if (!note.trim()) return;
        const s = get(),
          price = currentPrice(s);
        set({
          journal: [
            {
              id: uid(),
              date: date(s),
              symbol: s.symbol,
              direction: "Note",
              entry: price,
              exit: price,
              qty: 0,
              pnl: 0,
              note: note.trim(),
              sample: s.accountMode === "sample",
            },
            ...s.journal,
          ],
          notice: "Journal note saved locally",
        });
      },
      reset: () =>
        set({ ...emptyAccount(), notice: "Active paper account reset" }),
      resetDemo: () =>
        set({
          ...emptyAccount(),
          symbol: "ES",
          screen: "Terminal",
          cursor: 180,
          day: 0,
          liveTick: 13,
          mode: "paused",
          resumeMode: "live",
          playing: false,
          expiry: 0,
          alerts: [],
          notifications: [],
          accountMode: "paper",
          paperBackup: null,
          sampleAccount: sampleHistory(),
          guideStep: null,
          layout: { ...defaultLayout },
          savedLayouts: [],
          chartFullscreen: false,
          gamma: true,
          walls: true,
          showVwap: false,
          volume: true,
          cvd: true,
          crosshair: true,
          compact: false,
          timeframe: 5,
          notice: "Demo data and workspace reset",
        }),
      addAlert: (input) => {
        if (
          !instruments.some((i) => i.symbol === input.symbol) ||
          !Number.isFinite(input.threshold) ||
          input.threshold <= 0
        ) {
          set({ notice: "Enter a positive alert threshold." });
          return;
        }
        set((s) => ({
          alerts: [{ ...input, id: uid() }, ...s.alerts],
          notice: "Market alert created",
        }));
      },
      updateAlert: (id, enabled) =>
        set((s) => ({
          alerts: s.alerts.map((a) => (a.id === id ? { ...a, enabled } : a)),
        })),
      deleteAlert: (id) =>
        set((s) => ({ alerts: s.alerts.filter((a) => a.id !== id) })),
      readNotifications: () =>
        set((s) => ({
          notifications: s.notifications.map((n) => ({ ...n, read: true })),
        })),
      updateLayout: (data) =>
        set((s) => ({ layout: { ...s.layout, ...data } })),
      saveLayout: (name) => {
        if (!name.trim()) return;
        set((s) => ({
          savedLayouts: [
            ...s.savedLayouts,
            { id: uid(), name: name.trim(), layout: { ...s.layout } },
          ],
          notice: "Workspace layout saved",
        }));
      },
      loadLayout: (id) => {
        const saved = get().savedLayouts.find((l) => l.id === id);
        if (saved)
          set({
            layout: { ...saved.layout },
            notice: `${saved.name} layout loaded`,
          });
      },
      deleteLayout: (id) =>
        set((s) => ({
          savedLayouts: s.savedLayouts.filter((l) => l.id !== id),
        })),
      resetLayout: () =>
        set({
          layout: { ...defaultLayout },
          chartFullscreen: false,
          notice: "Workspace restored",
        }),
      startGuide: () => {
        const s = get();
        set({
          paperBackup: s.accountMode === "paper" ? account(s) : s.paperBackup,
          ...sampleHistory(),
          accountMode: "sample",
          sampleAccount: sampleHistory(),
          guideStep: 0,
          day: 0,
          cursor: 180,
          liveTick: 1,
          screen: "Terminal",
          symbol: "ES",
          mode: "live",
          playing: true,
          gamma: true,
          walls: true,
          chartFullscreen: false,
          notice: "Guided demo started · isolated sample account",
        });
        const p = session("ES")[179].trades[1].price;
        set((s) => ({
          alerts: [
            ...s.alerts.filter((a) => !a.sample),
            {
              id: "guide-price",
              symbol: "ES",
              type: "price",
              threshold: p,
              direction: p >= session("ES")[179].open ? "above" : "below",
              level: "flip",
              enabled: true,
              sample: true,
            },
          ],
        }));
      },
      nextGuide: () => {
        const s = get();
        if (s.guideStep === null) return;
        const step = Math.min(10, s.guideStep + 1);
        set({ guideStep: step, chartFullscreen: false });
        if (step === 1) set({ symbol: "NQ" });
        if (step === 2) set({ symbol: "ES", gamma: true, walls: true });
        if (step >= 3 && step <= 6)
          set({
            screen: (
              [
                "Gamma & Options",
                "Liquidity",
                "Order Flow",
                "Profile & DOM",
              ] as Screen[]
            )[step - 3],
          });
        if (step === 7) {
          set({
            screen: "Terminal",
            symbol: "ES",
            mode: "paused",
            playing: false,
            liveTick: 13,
          });
          const data = session("ES"),
            index = data.findIndex(
              (c, i) =>
                i >= 165 && i < 230 && data[i + 1].close > c.close + 0.25,
            );
          get().seek(index + 1);
          const price = currentPrice(get());
          get().place({
            side: "Buy",
            type: "Market",
            qty: 1,
            price,
            stop: price - 5,
            target: price + 0.25,
          });
        }
        if (step === 8) {
          get().advance();
          const data = session("ES"),
            index = data.findIndex(
              (c, i) =>
                i >= 190 && i < 270 && data[i + 1].close < c.close - 0.25,
            );
          get().seek(index + 1);
          const price = currentPrice(get());
          get().place({
            side: "Buy",
            type: "Market",
            qty: 1,
            price,
            stop: price - 0.25,
            target: price + 10,
          });
          get().advance();
          set({
            screen: "Intelligence",
            mode: "paused",
            playing: false,
            sampleAccount: account(get()),
          });
        }
        if (step === 9) {
          get().seek(140);
          set({
            screen: "Intelligence",
            mode: "replay",
            playing: true,
            speed: 5,
          });
        }
        if (step === 10)
          set({
            screen: "Intelligence",
            playing: false,
            mode: "paused",
            sampleAccount: account(get()),
          });
      },
      exitGuide: () => {
        const s = get();
        set({
          ...(s.paperBackup || emptyAccount()),
          sampleAccount: account(s),
          paperBackup: null,
          accountMode: "paper",
          guideStep: null,
          mode: "paused",
          playing: false,
          liveTick: 13,
          notice: "Guided demo exited · your paper account restored",
        });
      },
    }),
    {
      name: "market-fusion-v1",
      partialize: (s) => ({
        symbol: s.symbol,
        timeframe: s.timeframe,
        day: s.day,
        cursor: s.cursor,
        liveTick: s.liveTick,
        resumeMode: s.mode === "paused" ? s.resumeMode : s.mode,
        expiry: s.expiry,
        gamma: s.gamma,
        walls: s.walls,
        showVwap: s.showVwap,
        volume: s.volume,
        cvd: s.cvd,
        crosshair: s.crosshair,
        compact: s.compact,
        liveInterval: s.liveInterval,
        speed: s.speed,
        layout: s.layout,
        savedLayouts: s.savedLayouts,
        alerts: s.alerts,
        notifications: s.notifications,
        ...account(s),
        accountMode: s.accountMode,
        paperBackup: s.paperBackup,
        sampleAccount: s.sampleAccount,
        guideStep: s.guideStep,
      }),
    },
  ),
);
function date(s: Pick<State, "day">) {
  return new Date((1773651600 + s.day * 86400) * 1000)
    .toISOString()
    .slice(0, 10);
}
function eligible(o: Order, price: number) {
  return (
    o.type === "Market" ||
    (o.type === "Limit" &&
      (o.side === "Buy" ? price <= o.price : price >= o.price)) ||
    (o.type === "Stop" &&
      (o.side === "Buy" ? price >= o.price : price <= o.price))
  );
}
function notify(message: string, kind: Notification["kind"]) {
  const s = useMarket.getState(),
    c = currentCandles(s).at(-1)!;
  useMarket.setState({
    notifications: [
      {
        id: uid(),
        message,
        kind,
        time: c.trades.at(-1)!.time,
        read: false,
        sample: s.accountMode === "sample",
      },
      ...s.notifications,
    ].slice(0, 100),
  });
}
function processMarket(previous: State) {
  let s = useMarket.getState();
  for (const o of s.orders.filter((o) => o.status === "Working")) {
    const price = currentPrice(s, o.symbol);
    if (eligible(o, price)) fillOrder(o.id, price);
  }
  s = useMarket.getState();
  for (const p of s.positions) {
    const price = currentPrice(s, p.symbol);
    if (p.stop !== undefined && (p.qty > 0 ? price <= p.stop : price >= p.stop))
      s.close(p.symbol, "Stop loss");
    else if (
      p.target !== undefined &&
      (p.qty > 0 ? price >= p.target : price <= p.target)
    )
      s.close(p.symbol, "Take profit");
  }
  evaluateAlerts(previous);
}
function evaluateAlerts(previous: State) {
  const s = useMarket.getState();
  for (const a of s.alerts.filter(
    (a) =>
      a.enabled &&
      (a.sample ? s.accountMode === "sample" : s.accountMode === "paper"),
  )) {
    const instrument = instruments.find((i) => i.symbol === a.symbol)!,
      data = currentCandles(s, a.symbol),
      c = data.at(-1)!,
      old = currentCandles(previous, a.symbol).at(-1)!,
      stamp = c.time;
    if (a.lastTriggered === stamp) continue;
    let trigger = false;
    if (a.type === "price" || a.type === "gamma") {
      if (a.type === "gamma" && !instrument.options) continue;
      const threshold =
        a.type === "gamma"
          ? levels(instrument, c.close, s.expiry)[a.level]
          : a.threshold;
      trigger =
        a.direction === "above"
          ? old.close < threshold && c.close >= threshold
          : old.close > threshold && c.close <= threshold;
    }
    if (a.type === "volume") {
      const history = data.slice(Math.max(0, data.length - 21), -1),
        mean =
          history.reduce((sum, c) => sum + c.volume, 0) /
          Math.max(1, history.length);
      trigger = history.length > 0 && c.volume >= mean * a.threshold;
    }
    if (a.type === "imbalance")
      trigger =
        (Math.abs(c.delta) / Math.max(1, c.volume)) * 100 >= a.threshold;
    if (a.type === "liquidity") {
      const total = (c: typeof old) =>
        book(instrument, c.close, c.trades.at(-1)!.time).reduce(
          (sum, r) => sum + r.bid + r.ask,
          0,
        );
      trigger =
        Math.abs(total(c) / Math.max(1, total(old)) - 1) * 100 >= a.threshold;
    }
    if (trigger) {
      useMarket.setState((t) => ({
        alerts: t.alerts.map((rule) =>
          rule.id === a.id ? { ...rule, lastTriggered: stamp } : rule,
        ),
      }));
      notify(
        `${a.symbol} ${a.type === "price" ? "price crossed" : a.type === "gamma" ? `crossed ${a.level}` : a.type === "volume" ? "unusual volume" : a.type === "imbalance" ? "order flow imbalance" : "liquidity changed"} · ${c.close.toFixed(2)}`,
        "alert",
      );
    }
  }
}
function fillOrder(id: string, price: number, reason = "Paper execution") {
  const s = useMarket.getState(),
    o = s.orders.find((o) => o.id === id);
  if (!o || o.status !== "Working") return;
  const instrument = instruments.find((i) => i.symbol === o.symbol)!,
    p = s.positions.find((p) => p.symbol === o.symbol),
    signed = o.qty * (o.side === "Buy" ? 1 : -1);
  if (
    o.reduceOnly &&
    (!p || Math.sign(p.qty) === Math.sign(signed) || o.qty > Math.abs(p.qty))
  ) {
    useMarket.setState({
      orders: s.orders.map((order) =>
        order.id === id ? { ...order, status: "Cancelled" } : order,
      ),
      notice: "Reduce-only order cancelled because the position changed",
    });
    notify(
      `${o.symbol} reduce-only order cancelled · position changed`,
      "order",
    );
    return;
  }
  const positions = s.positions.filter((p) => p.symbol !== o.symbol);
  let journal = s.journal,
    realized = s.realized;
  if (!p)
    positions.push({
      symbol: o.symbol,
      qty: signed,
      avg: price,
      stop: o.stop,
      target: o.target,
    });
  else if (Math.sign(p.qty) === Math.sign(signed))
    positions.push({
      ...p,
      qty: p.qty + signed,
      avg:
        (p.avg * Math.abs(p.qty) + price * o.qty) / (Math.abs(p.qty) + o.qty),
      stop: o.stop ?? p.stop,
      target: o.target ?? p.target,
    });
  else {
    const qty = Math.min(Math.abs(p.qty), o.qty),
      pnl = (price - p.avg) * Math.sign(p.qty) * qty * instrument.multiplier;
    realized += pnl;
    journal = [
      {
        id: uid(),
        date: date(s),
        symbol: o.symbol,
        direction: p.qty > 0 ? "Long" : "Short",
        entry: p.avg,
        exit: price,
        qty,
        pnl,
        note: reason,
        sample: s.accountMode === "sample",
      },
      ...journal,
    ];
    const remaining = p.qty + signed;
    if (remaining)
      positions.push({
        symbol: o.symbol,
        qty: remaining,
        avg: Math.sign(remaining) === Math.sign(p.qty) ? p.avg : price,
        stop: Math.sign(remaining) === Math.sign(p.qty) ? p.stop : o.stop,
        target: Math.sign(remaining) === Math.sign(p.qty) ? p.target : o.target,
      });
  }
  useMarket.setState({
    positions,
    journal,
    realized,
    orders: s.orders.map((v) =>
      v.id === id ? { ...v, fillPrice: price, status: "Filled" } : v,
    ),
  });
  notify(
    `${o.side} ${o.qty} ${o.symbol} filled @ ${price.toFixed(2)} · ${reason}`,
    "order",
  );
}
