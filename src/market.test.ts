import { describe, it, expect, beforeEach } from "vitest";
import {
  aggregate,
  book,
  footprint,
  generateSession,
  instruments,
  optionsChain,
  profileLevels,
  liquidityBook,
  risk,
  session,
  volumeProfile,
} from "./market";
import { useMarket } from "./store";
describe("deterministic market engine", () => {
  it("value area expands contiguously around POC to cover at least 70% of traded volume", () => {
    const candles = session("ES"),
      rows = volumeProfile(candles, instruments[0]),
      p = profileLevels(candles, instruments[0]);
    expect(p.poc).toBe(
      rows.reduce((best, row) => (row.volume > best.volume ? row : best)).price,
    );
    expect(p.val).toBeLessThanOrEqual(p.poc);
    expect(p.vah).toBeGreaterThanOrEqual(p.poc);
    expect(
      rows
        .filter((r) => r.price >= p.val && r.price <= p.vah)
        .reduce((s, r) => s + r.volume, 0),
    ).toBeGreaterThanOrEqual(rows.reduce((s, r) => s + r.volume, 0) * 0.7);
  });
  it("liquidity snapshots and replay dates are deterministic", () => {
    const a = liquidityBook(instruments[0], 6051.25, 1773651600, 5990, 6090, 1);
    expect(a).toEqual(
      liquidityBook(instruments[0], 6051.25, 1773651600, 5990, 6090, 1),
    );
    expect(a.every((r) => r.bid >= 0 && r.ask >= 0)).toBe(true);
    expect(session("ES", 2)[0].time - session("ES", 0)[0].time).toBe(2 * 86400);
  });
  for (const instrument of instruments)
    it(`${instrument.symbol}: prices, trades, volume and footprints reconcile`, () => {
      const candles = generateSession(instrument);
      expect(candles).toEqual(generateSession(instrument));
      for (const c of candles) {
        expect(c.volume).toBe(c.trades.reduce((s, t) => s + t.size, 0));
        expect(c.buy + c.sell).toBe(c.volume);
        expect(c.delta).toBe(c.buy - c.sell);
        expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
        expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
        for (const t of c.trades)
          expect(t.price / instrument.tick).toBeCloseTo(
            Math.round(t.price / instrument.tick),
            5,
          );
        const fp = footprint(c, instrument);
        expect(fp.reduce((s, r) => s + r.bid + r.ask, 0)).toBe(c.volume);
      }
      expect(
        volumeProfile(candles, instrument).reduce((s, r) => s + r.volume, 0),
      ).toBe(candles.reduce((s, c) => s + c.volume, 0));
    });
  it("aggregates without losing volume, delta, OHLC or trades", () => {
    const input = session("ES"),
      result = aggregate(input, 15);
    expect(result).toHaveLength(22);
    expect(result[0].open).toBe(input[0].open);
    expect(result.at(-1)!.close).toBe(input.at(-1)!.close);
    expect(result.reduce((s, c) => s + c.volume, 0)).toBe(
      input.reduce((s, c) => s + c.volume, 0),
    );
    expect(result.flatMap((c) => c.trades)).toHaveLength(
      input.flatMap((c) => c.trades).length,
    );
  });
  it("book respects the market and option filters change analytics", () => {
    const es = instruments[0],
      b = book(es, 6051.25, 1);
    expect(Math.max(...b.filter((v) => v.bid).map((v) => v.price))).toBe(
      6051.25,
    );
    expect(Math.min(...b.filter((v) => v.ask).map((v) => v.price))).toBe(
      6051.5,
    );
    expect(optionsChain(instruments[2], 43218, 0)).toEqual([]);
    expect(optionsChain(es, 6051.25, 0)).not.toEqual(
      optionsChain(es, 6051.25, 1),
    );
  });
  it("computes risk, reward and conservative position size", () => {
    const r = risk(6051.25, 6028, 6080, 50, 1, 1500);
    expect(r.points).toBe(23.25);
    expect(r.reward).toBe(28.75);
    expect(r.ratio).toBeCloseTo(1.236559);
    expect(r.loss).toBe(1162.5);
    expect(r.profit).toBe(1437.5);
    expect(r.size).toBe(1);
    expect(r.valid).toBe(true);
    expect(risk(100, 100, 120, 50, 1, 500).valid).toBe(false);
    expect(risk(100, 110, 80, 50, 1, 500).valid).toBe(true);
  });
});
describe("paper execution", () => {
  beforeEach(() => {
    useMarket.getState().reset();
    useMarket.setState({ symbol: "ES", day: 0, cursor: 100 });
  });
  it("fills, averages, reduces and reverses positions with correct P&L", () => {
    const s = () => useMarket.getState(),
      p = session("ES")[99].close;
    s().place({ side: "Buy", qty: 2, price: p, type: "Market" });
    expect(s().positions[0].qty).toBe(2);
    expect(s().positions[0].avg).toBe(p);
    s().advance();
    const p2 = session("ES")[100].close;
    s().place({ side: "Sell", qty: 1, price: p2, type: "Market" });
    expect(s().positions[0].qty).toBe(1);
    expect(s().realized).toBe((p2 - p) * 50);
    s().place({ side: "Sell", qty: 3, price: p2, type: "Market" });
    expect(s().positions[0].qty).toBe(-2);
    expect(s().positions[0].avg).toBe(p2);
    s().close("ES");
    expect(s().positions).toHaveLength(0);
    expect(s().journal).toHaveLength(3);
  });
  it("limits rest, cancel, and fill only at eligible replay prices", () => {
    const s = () => useMarket.getState(),
      p = session("ES")[99].close;
    s().place({ side: "Buy", qty: 1, price: p - 100, type: "Limit" });
    expect(s().orders[0].status).toBe("Working");
    s().advance();
    expect(s().positions).toHaveLength(0);
    s().cancel(s().orders[0].id);
    expect(s().orders[0].status).toBe("Cancelled");
    s().place({ side: "Buy", qty: 1, price: p + 100, type: "Limit" });
    expect(s().orders[0].status).toBe("Filled");
  });
  it("protective stop closes a position when replay crosses it", () => {
    const s = () => useMarket.getState(),
      data = session("ES");
    const index = data.findIndex(
      (c, i) => i > 80 && i < 200 && data[i + 1].close < c.close - 0.25,
    );
    s().seek(index + 1);
    const p = data[index].close;
    s().place({
      side: "Buy",
      qty: 1,
      price: p,
      type: "Market",
      stop: p - 0.25,
    });
    expect(s().positions).toHaveLength(1);
    s().advance();
    expect(s().positions).toHaveLength(0);
    expect(s().journal[0].note).toBe("Stop loss");
  });
  it("rejects invalid quantities and index executions", () => {
    const s = () => useMarket.getState();
    s().place({ side: "Buy", qty: 0, price: 6000, type: "Market" });
    expect(s().positions).toHaveLength(0);
    s().select("SPX");
    s().place({ side: "Buy", qty: 1, price: 6000, type: "Market" });
    expect(s().positions).toHaveLength(0);
  });
});
