import { create } from "zustand";
import { persist } from "zustand/middleware";
import { instruments, roundTick, session } from "./market";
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
};
type State = {
  screen: Screen;
  symbol: string;
  timeframe: number;
  cursor: number;
  day: number;
  playing: boolean;
  speed: number;
  gamma: boolean;
  walls: boolean;
  showVwap: boolean;
  volume: boolean;
  cvd: boolean;
  crosshair: boolean;
  compact: boolean;
  orders: Order[];
  positions: Position[];
  journal: Journal[];
  realized: number;
  notice: string;
  set: (data: Partial<State>) => void;
  select: (symbol: string) => void;
  place: (order: Omit<Order, "id" | "status" | "symbol">) => void;
  cancel: (id: string) => void;
  close: (symbol: string) => void;
  advance: () => void;
  addNote: (note: string) => void;
  reset: () => void;
  protect: (
    symbol: string,
    stop: number | undefined,
    target: number | undefined,
  ) => void;
};
const uid = () => globalThis.crypto.randomUUID();
export const useMarket = create<State>()(
  persist(
    (set, get) => ({
      screen: "Terminal",
      symbol: "ES",
      timeframe: 5,
      cursor: 330,
      day: 0,
      playing: false,
      speed: 10,
      gamma: true,
      walls: true,
      showVwap: false,
      volume: true,
      cvd: true,
      crosshair: true,
      compact: false,
      orders: [],
      positions: [],
      journal: [],
      realized: 0,
      notice: "",
      set: (data) => set(data),
      select: (symbol) => set({ symbol, notice: `${symbol} workspace loaded` }),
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
          input.price <= 0
        ) {
          set({ notice: "Enter a valid price and quantity (1–1,000)." });
          return;
        }
        const price = session(s.symbol, s.day)[s.cursor - 1].close;
        const order: Order = {
          ...input,
          price: roundTick(input.price, instrument.tick),
          symbol: s.symbol,
          id: uid(),
          status: "Working",
        };
        const fill =
          input.type === "Market" ||
          (input.type === "Limit" &&
            (input.side === "Buy"
              ? price <= order.price
              : price >= order.price)) ||
          (input.type === "Stop" &&
            (input.side === "Buy"
              ? price >= order.price
              : price <= order.price));
        set({
          orders: [order, ...s.orders],
          notice: fill ? "Paper order filled" : "Paper order working",
        });
        if (fill) fillOrder(order.id, price);
      },
      cancel: (id) =>
        set((s) => ({
          orders: s.orders.map((o) =>
            o.id === id && o.status === "Working"
              ? { ...o, status: "Cancelled" }
              : o,
          ),
          notice: "Working order cancelled",
        })),
      close: (symbol) => {
        const s = get(),
          p = s.positions.find((p) => p.symbol === symbol);
        if (!p) return;
        const previous = s.symbol;
        set({ symbol });
        get().place({
          side: p.qty > 0 ? "Sell" : "Buy",
          qty: Math.abs(p.qty),
          price: session(symbol, s.day)[s.cursor - 1].close,
          type: "Market",
        });
        set({ symbol: previous });
      },
      advance: () => {
        const s = get();
        if (s.cursor >= 330) {
          set({ playing: false });
          return;
        }
        const cursor = s.cursor + 1;
        set({ cursor });
        for (const order of get().orders.filter(
          (o) => o.status === "Working",
        )) {
          const price = session(order.symbol, s.day)[cursor - 1].close;
          if (
            (order.type === "Limit" &&
              (order.side === "Buy"
                ? price <= order.price
                : price >= order.price)) ||
            (order.type === "Stop" &&
              (order.side === "Buy"
                ? price >= order.price
                : price <= order.price))
          )
            fillOrder(order.id, price);
        }
        for (const p of get().positions) {
          const price = session(p.symbol, s.day)[cursor - 1].close;
          if (
            (p.stop !== undefined &&
              (p.qty > 0 ? price <= p.stop : price >= p.stop)) ||
            (p.target !== undefined &&
              (p.qty > 0 ? price >= p.target : price <= p.target))
          )
            get().close(p.symbol);
        }
      },
      protect: (symbol, stop, target) =>
        set((s) => ({
          positions: s.positions.map((p) =>
            p.symbol === symbol ? { ...p, stop, target } : p,
          ),
          notice: "Position protection updated",
        })),
      addNote: (note) => {
        const s = get(),
          price = session(s.symbol, s.day)[s.cursor - 1].close;
        set({
          journal: [
            {
              id: uid(),
              date: new Date((1773651600 + s.day * 86400) * 1000)
                .toISOString()
                .slice(0, 10),
              symbol: s.symbol,
              direction: "Note",
              entry: price,
              exit: price,
              qty: 0,
              pnl: 0,
              note,
            },
            ...s.journal,
          ],
          notice: "Journal note saved locally",
        });
      },
      reset: () =>
        set({
          orders: [],
          positions: [],
          journal: [],
          realized: 0,
          cursor: 330,
          playing: false,
          notice: "Paper account reset",
        }),
    }),
    {
      name: "market-fusion-v1",
      partialize: (s) => ({
        symbol: s.symbol,
        timeframe: s.timeframe,
        gamma: s.gamma,
        walls: s.walls,
        showVwap: s.showVwap,
        volume: s.volume,
        cvd: s.cvd,
        crosshair: s.crosshair,
        compact: s.compact,
        orders: s.orders,
        positions: s.positions,
        journal: s.journal,
        realized: s.realized,
      }),
    },
  ),
);
function fillOrder(id: string, price: number) {
  const s = useMarket.getState(),
    o = s.orders.find((o) => o.id === id);
  if (!o || o.status !== "Working") return;
  const instrument = instruments.find((i) => i.symbol === o.symbol)!,
    p = s.positions.find((p) => p.symbol === o.symbol),
    signed = o.qty * (o.side === "Buy" ? 1 : -1);
  let positions = s.positions.filter((p) => p.symbol !== o.symbol),
    journal = s.journal,
    realized = s.realized;
  if (!p)
    positions = [
      ...positions,
      {
        symbol: o.symbol,
        qty: signed,
        avg: price,
        stop: o.stop,
        target: o.target,
      },
    ];
  else if (Math.sign(p.qty) === Math.sign(signed))
    positions = [
      ...positions,
      {
        ...p,
        qty: p.qty + signed,
        avg:
          (p.avg * Math.abs(p.qty) + price * o.qty) / (Math.abs(p.qty) + o.qty),
      },
    ];
  else {
    const closed = Math.min(Math.abs(p.qty), o.qty),
      pnl = (price - p.avg) * Math.sign(p.qty) * closed * instrument.multiplier;
    realized += pnl;
    journal = [
      {
        id: uid(),
        date: new Date((1773651600 + s.day * 86400) * 1000)
          .toISOString()
          .slice(0, 10),
        symbol: o.symbol,
        direction: p.qty > 0 ? "Long" : "Short",
        entry: p.avg,
        exit: price,
        qty: closed,
        pnl,
        note: "Paper execution · deterministic session",
      },
      ...journal,
    ];
    const remaining = p.qty + signed;
    if (remaining)
      positions = [
        ...positions,
        {
          symbol: o.symbol,
          qty: remaining,
          avg: Math.sign(remaining) === Math.sign(p.qty) ? p.avg : price,
          stop: Math.sign(remaining) === Math.sign(p.qty) ? p.stop : o.stop,
          target:
            Math.sign(remaining) === Math.sign(p.qty) ? p.target : o.target,
        },
      ];
  }
  useMarket.setState({
    positions,
    journal,
    realized,
    orders: s.orders.map((v) =>
      v.id === id ? { ...v, price, status: "Filled" } : v,
    ),
  });
}
