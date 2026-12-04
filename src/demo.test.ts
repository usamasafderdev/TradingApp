import { beforeEach, describe, expect, it } from "vitest";
import {
  accountTotals,
  currentCandles,
  currentPrice,
  useMarket,
} from "./store";
import {
  book,
  footprint,
  instruments,
  levels,
  liquidityBook,
  marketCandles,
  optionsChain,
  session,
  tpoProfile,
} from "./market";
const s = () => useMarket.getState();
beforeEach(() => s().resetDemo());
describe("shared market stream", () => {
  it("has distinct instrument returns while micro contracts track their parent", () => {
    const changes = instruments.map((i) => {
      const c = marketCandles(i.symbol, 0, 180);
      return ((c.at(-1)!.close / c[0].open - 1) * 100).toFixed(2);
    });
    expect(new Set(changes).size).toBeGreaterThan(5);
    expect(changes[0]).toBe(changes[4]);
    expect(changes[1]).toBe(changes[5]);
  });
  it("reveals deterministic trades into evolving candles with reconciled CVD", () => {
    s().set({ cursor: 180, liveTick: 1 });
    const first = currentCandles(s()).at(-1)!;
    expect(first.trades).toHaveLength(1);
    const initialVolume = first.volume;
    s().advanceLive();
    const next = currentCandles(s()).at(-1)!;
    expect(next.trades).toHaveLength(2);
    expect(next.volume).toBeGreaterThan(initialVolume);
    expect(next.close).toBe(next.trades.at(-1)!.price);
    expect(next.cvd).toBe(
      currentCandles(s())
        .slice(0, -1)
        .reduce((sum, c) => sum + c.delta, 0) + next.delta,
    );
    expect(currentCandles(s())).toEqual(marketCandles("ES", 0, 180, 2));
  });
  it("continues the live stream beyond the historical endpoint", () => {
    s().set({ cursor: 330, liveTick: 13 });
    s().advanceLive();
    expect(s().cursor).toBe(331);
    expect(currentCandles(s()).at(-1)!.trades).toHaveLength(1);
    for (let n = 0; n < 13; n++) s().advanceLive();
    expect(s().cursor).toBe(332);
    expect(currentPrice(s())).toBeGreaterThan(0);
  });
  it("synchronizes exact ladder depth with the same heatmap snapshot", () => {
    const instrument = instruments[0],
      spot = currentPrice(s()),
      time = currentCandles(s()).at(-1)!.trades.at(-1)!.time;
    const ladder = book(instrument, spot, time),
      heat = liquidityBook(
        instrument,
        spot,
        time,
        spot - 2.5,
        spot + 2.5,
        0.25,
      );
    for (const row of ladder) {
      const same = heat.find((h) => h.price === row.price)!;
      expect(same.bid).toBe(row.bid);
      expect(same.ask).toBe(row.ask);
    }
    expect(heat).not.toEqual(
      liquidityBook(instrument, spot, time + 60, spot - 2.5, spot + 2.5, 0.25),
    );
  });
  it("aligns footprint rows on a shared tick grid without losing trades", () => {
    for (const c of session("ES").slice(160, 170)) {
      const rows = footprint(c, instruments[0], 0.5);
      expect(rows.reduce((sum, r) => sum + r.bid + r.ask, 0)).toBe(c.volume);
      expect(rows.every((r) => Number.isInteger(r.price / 0.5))).toBe(true);
    }
  });
  it("derives TPO letters from actual 30-minute auction intervals", () => {
    const data = session("ES").slice(0, 90),
      rows = tpoProfile(data, instruments[0]);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => /^[ABC]*$/.test(r.letters))).toBe(true);
    expect(rows.some((r) => r.letters.length > 1)).toBe(true);
  });
  it("derives gamma walls from OI and keeps the calculation transparent across expiries", () => {
    for (const expiry of [0, 1, 2]) {
      const chain = optionsChain(instruments[0], 6051.25, expiry),
        l = levels(instruments[0], 6051.25, expiry);
      expect(l.call).toBe(
        chain.reduce((a, b) => (b.coi > a.coi ? b : a)).strike,
      );
      expect(l.put).toBe(
        chain.reduce((a, b) => (b.poi > a.poi ? b : a)).strike,
      );
      expect(l.flip).toBeGreaterThan(l.put);
      expect(l.flip).toBeLessThan(l.call);
      for (const r of chain) {
        expect(r.gex).toBeCloseTo(
          (r.coi - r.poi) * r.gamma * 50 * 6051.25 ** 2 * 0.01,
          5,
        );
        expect(r.call - r.put).toBeCloseTo(6051.25 - r.strike);
      }
    }
    expect(levels(instruments[0], 6051.25, 0)).not.toEqual(
      levels(instruments[0], 6051.25, 2),
    );
  });
});
describe("paper account and safety of local actions", () => {
  it("revalidates resting reduce-only orders at execution and rejects marketable post-only orders", () => {
    const data = session("ES"),
      index = data.findIndex(
        (c, i) => i > 100 && i < 230 && data[i + 1].close > c.close + 0.25,
      );
    s().seek(index + 1);
    const price = currentPrice(s());
    s().place({ side: "Buy", type: "Market", qty: 1, price });
    s().place({
      side: "Sell",
      type: "Limit",
      qty: 1,
      price: price + 0.25,
      reduceOnly: true,
    });
    const resting = s().orders[0].id;
    s().close("ES");
    s().advance();
    expect(s().orders.find((o) => o.id === resting)!.status).toBe("Cancelled");
    expect(s().positions).toHaveLength(0);
    const count = s().orders.length;
    s().place({
      side: "Buy",
      type: "Limit",
      qty: 1,
      price: currentPrice(s()) + 10,
      postOnly: true,
    });
    expect(s().orders).toHaveLength(count);
  });
  it("validates brackets and tick-rounds every execution input", () => {
    const price = currentPrice(s());
    s().place({ side: "Buy", type: "Market", qty: 1, price, stop: price + 1 });
    expect(s().orders).toHaveLength(0);
    s().place({
      side: "Buy",
      type: "Market",
      qty: 1,
      price,
      stop: price - 1.12,
      target: price + 2.12,
    });
    expect(s().positions).toHaveLength(1);
    expect(s().positions[0].stop! / 0.25).toBe(
      Math.round(s().positions[0].stop! / 0.25),
    );
    s().protect("ES", -5, price + 2);
    expect(s().positions[0].stop).toBe(price - 1);
  });
  it("executes take profit and records exact balance, equity and journal P&L", () => {
    const data = session("ES"),
      index = data.findIndex(
        (c, i) => i > 100 && i < 230 && data[i + 1].close > c.close + 0.25,
      );
    s().seek(index + 1);
    const entry = currentPrice(s());
    s().place({
      side: "Buy",
      type: "Market",
      qty: 2,
      price: entry,
      stop: entry - 20,
      target: entry + 0.25,
    });
    expect(accountTotals(s()).balance).toBe(100000);
    s().advance();
    expect(s().positions).toHaveLength(0);
    const expected = (data[index + 1].close - entry) * 2 * 50;
    expect(s().realized).toBe(expected);
    expect(s().journal[0].note).toBe("Take profit");
    expect(accountTotals(s()).equity).toBe(100000 + expected);
  });
  it("marks open positions to the same live price without changing realized P&L", () => {
    s().set({ cursor: 180, liveTick: 1 });
    const entry = currentPrice(s());
    s().place({ side: "Sell", type: "Market", qty: 3, price: entry });
    s().advanceLive();
    expect(accountTotals(s()).unrealized).toBe(
      (currentPrice(s()) - entry) * -3 * 50,
    );
    expect(s().realized).toBe(0);
  });
  it("does not change executions when scrubbing a replay", () => {
    s().place({ side: "Buy", type: "Limit", qty: 1, price: 1 });
    s().seek(20, 2);
    expect(s().orders[0].status).toBe("Working");
    expect(s().journal).toHaveLength(0);
    expect(s().day).toBe(2);
    expect(s().playing).toBe(false);
  });
});
describe("alerts, layouts and guided scenario", () => {
  it("triggers a gamma crossing from the same modeled flip shown on charts", () => {
    const data = session("ES"),
      index = data.findIndex(
        (c, i) =>
          i < 329 &&
          c.close < levels(instruments[0], data[i + 1].close).flip &&
          data[i + 1].close >= levels(instruments[0], data[i + 1].close).flip,
      );
    expect(index).toBeGreaterThan(0);
    s().seek(index + 1);
    s().addAlert({
      type: "gamma",
      symbol: "ES",
      threshold: 1,
      direction: "above",
      level: "flip",
      enabled: true,
    });
    s().advance();
    expect(
      s().notifications.some(
        (n) => n.kind === "alert" && n.message.includes("crossed flip"),
      ),
    ).toBe(true);
  });
  it("triggers a crossing once from actual prices and respects enabled state", () => {
    s().set({ cursor: 180, liveTick: 1 });
    const threshold = session("ES")[179].trades[1].price;
    s().addAlert({
      type: "price",
      symbol: "ES",
      threshold,
      direction: "above",
      level: "flip",
      enabled: true,
    });
    s().advanceLive();
    expect(s().notifications.filter((n) => n.kind === "alert")).toHaveLength(1);
    s().advanceLive();
    expect(s().notifications.filter((n) => n.kind === "alert")).toHaveLength(1);
    s().updateAlert(s().alerts[0].id, false);
    s().seek(180);
    s().set({ liveTick: 1 });
    s().advanceLive();
    expect(s().notifications.filter((n) => n.kind === "alert")).toHaveLength(1);
    s().deleteAlert(s().alerts[0].id);
    expect(s().alerts).toHaveLength(0);
  });
  it.each(["volume", "imbalance", "liquidity"] as const)(
    "triggers %s alerts from the stream",
    (type) => {
      s().set({ cursor: 180, liveTick: 12 });
      s().addAlert({
        type,
        symbol: "ES",
        threshold: 0.001,
        direction: "above",
        level: "flip",
        enabled: true,
      });
      s().advanceLive();
      expect(s().notifications.some((n) => n.kind === "alert")).toBe(true);
    },
  );
  it("saves a copy of a layout, loads and resets it", () => {
    s().updateLayout({ watchlist: false, sideWidth: 350 });
    s().saveLayout("Review");
    s().updateLayout({ watchlist: true, sideWidth: 250 });
    s().loadLayout(s().savedLayouts[0].id);
    expect(s().layout.sideWidth).toBe(350);
    expect(s().layout.watchlist).toBe(false);
    s().resetLayout();
    expect(s().layout.watchlist).toBe(true);
    s().deleteLayout(s().savedLayouts[0].id);
    expect(s().savedLayouts).toHaveLength(0);
  });
  it("runs all guide steps with real protection exits and restores the user account", () => {
    s().addNote("Private client note");
    s().place({
      side: "Buy",
      type: "Market",
      qty: 2,
      price: currentPrice(s()),
    });
    const original = {
      orders: s().orders,
      positions: s().positions,
      journal: s().journal,
      realized: s().realized,
    };
    s().startGuide();
    expect(s().accountMode).toBe("sample");
    expect(s().playing).toBe(true);
    expect(s().cursor).toBeLessThan(330);
    expect(s().journal.every((e) => e.sample)).toBe(true);
    for (let i = 0; i < 10; i++) s().nextGuide();
    expect(s().guideStep).toBe(10);
    expect(s().journal.some((e) => e.note === "Take profit")).toBe(true);
    expect(s().journal.some((e) => e.note === "Stop loss")).toBe(true);
    expect(s().positions).toHaveLength(0);
    s().exitGuide();
    expect({
      orders: s().orders,
      positions: s().positions,
      journal: s().journal,
      realized: s().realized,
    }).toEqual(original);
    expect(s().sampleAccount.journal.length).toBeGreaterThan(3);
    expect(s().accountMode).toBe("paper");
  });
  it("restarts the guide without overwriting the private account backup", () => {
    s().addNote("Keep this");
    const original = s().journal;
    s().startGuide();
    s().nextGuide();
    s().startGuide();
    expect(s().guideStep).toBe(0);
    s().exitGuide();
    expect(s().journal).toEqual(original);
  });
  it("resets demo data while retaining the deterministic source", () => {
    s().addNote("Clear this");
    s().saveLayout("Clear layout");
    s().startGuide();
    s().resetDemo();
    expect(s().orders).toHaveLength(0);
    expect(s().journal).toHaveLength(0);
    expect(s().alerts).toHaveLength(0);
    expect(s().savedLayouts).toHaveLength(0);
    expect(s().guideStep).toBeNull();
    expect(s().mode).toBe("paused");
    expect(s().cursor).toBe(180);
    expect(s().sampleAccount.journal).toHaveLength(3);
  });
});
