export type Instrument = {
  symbol: string;
  name: string;
  base: number;
  tick: number;
  multiplier: number;
  options: boolean;
};
export const instruments: Instrument[] = [
  {
    symbol: "ES",
    name: "E-mini S&P 500",
    base: 6051.25,
    tick: 0.25,
    multiplier: 50,
    options: true,
  },
  {
    symbol: "NQ",
    name: "E-mini Nasdaq 100",
    base: 21487.5,
    tick: 0.25,
    multiplier: 20,
    options: true,
  },
  {
    symbol: "YM",
    name: "E-mini Dow",
    base: 43218,
    tick: 1,
    multiplier: 5,
    options: false,
  },
  {
    symbol: "RTY",
    name: "E-mini Russell 2000",
    base: 2221.9,
    tick: 0.1,
    multiplier: 50,
    options: true,
  },
  {
    symbol: "MES",
    name: "Micro E-mini S&P 500",
    base: 6051.25,
    tick: 0.25,
    multiplier: 5,
    options: true,
  },
  {
    symbol: "MNQ",
    name: "Micro E-mini Nasdaq 100",
    base: 21487.5,
    tick: 0.25,
    multiplier: 2,
    options: true,
  },
  {
    symbol: "GC",
    name: "Gold Futures",
    base: 2713.8,
    tick: 0.1,
    multiplier: 100,
    options: true,
  },
  {
    symbol: "CL",
    name: "Crude Oil Futures",
    base: 78.42,
    tick: 0.01,
    multiplier: 1000,
    options: true,
  },
  {
    symbol: "SPX",
    name: "S&P 500 Index",
    base: 6048.5,
    tick: 0.01,
    multiplier: 100,
    options: true,
  },
];
export type Trade = {
  time: number;
  price: number;
  size: number;
  side: "buy" | "sell";
};
export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  buy: number;
  sell: number;
  delta: number;
  cvd: number;
  trades: Trade[];
};
export const roundTick = (value: number, tick: number) =>
  Number((Math.round(value / tick) * tick).toFixed(4));
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function generateSession(instrument: Instrument, day = 0): Candle[] {
  const family =
    instrument.symbol === "MES"
      ? "ES"
      : instrument.symbol === "MNQ"
        ? "NQ"
        : instrument.symbol;
  const seed = [...family].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const random = rng(125 + day + seed);
  const scale = instrument.base / 6051.25;
  const tick = instrument.tick;
  const anchors = [
    6018, 6026, 6020, 6040, 6053, 6040, 6061, 6057, 6072, 6055, 6047, 6018,
    6031, 6015, 6028, 6022, 6040, 6033, 6041, 6053, 6055, 6045, 6054, 6050,
    6051.25,
  ];
  const direction =
    family === "CL"
      ? -0.65
      : family === "GC"
        ? 0.42
        : family === "RTY"
          ? 1.28
          : family === "YM"
            ? 0.72
            : family === "NQ"
              ? 1.6
              : 1;
  const path = (value: number, index: number) =>
    instrument.base +
    (value - 6051.25) * scale * direction +
    Math.sin(index * 0.043 + seed) * scale * (family === "ES" ? 0 : 4);
  let previous = roundTick(path(anchors[0], 0), tick),
    cvd = 0;
  return Array.from({ length: 330 }, (_, i) => {
    const pos = (i / 329) * (anchors.length - 1),
      a = Math.floor(pos),
      b = Math.min(a + 1, anchors.length - 1);
    const target = roundTick(
      path(
        anchors[a] +
          (anchors[b] - anchors[a]) * (pos - a) +
          (i === 329 ? 0 : (random() - 0.5) * 4),
        i,
      ),
      tick,
    );
    const prices = [
      previous,
      roundTick(Math.max(previous, target) + (1 + random() * 2) * scale, tick),
      roundTick(Math.min(previous, target) - (1 + random() * 2) * scale, tick),
      ...Array.from({ length: 9 }, () =>
        roundTick(
          previous +
            (target - previous) * random() +
            (random() - 0.5) * 2 * scale,
          tick,
        ),
      ),
      target,
    ];
    const time = 1773651600 + day * 86400 + i * 60; // Fixed demonstration session: 09:00–14:29 UTC.
    const activity =
      0.25 +
      Math.pow(Math.sin(i * 0.071), 4) * 1.4 +
      random() * 0.8 +
      (a === 10 ? 0.65 : 0);
    const trades = prices.map((price, j): Trade => ({
      time: time + j * 4,
      price,
      size: Math.floor((15 + random() * 190) * activity),
      side: random() < (target >= previous ? 0.62 : 0.46) ? "buy" : "sell",
    }));
    const buy = trades
        .filter((t) => t.side === "buy")
        .reduce((s, t) => s + t.size, 0),
      sell = trades
        .filter((t) => t.side === "sell")
        .reduce((s, t) => s + t.size, 0);
    cvd += buy - sell;
    const candle = {
      time,
      open: previous,
      close: target,
      high: Math.max(...prices),
      low: Math.min(...prices),
      volume: buy + sell,
      buy,
      sell,
      delta: buy - sell,
      cvd,
      trades,
    };
    previous = target;
    return candle;
  });
}
const cache = new Map<string, Candle[]>();
export function session(symbol: string, day = 0, count = 330) {
  const key = `${symbol}-${day}`;
  if (!cache.has(key))
    cache.set(
      key,
      generateSession(
        instruments.find((i) => i.symbol === symbol)!,
        day,
      ),
    );
  const data = cache.get(key)!,
    instrument = instruments.find((i) => i.symbol === symbol)!;
  while (data.length < count) {
    const index = data.length,
      previous = data.at(-1)!,
      random = rng(
        index * 997 +
          day * 131 +
          [...symbol].reduce((s, c) => s + c.charCodeAt(0), 0),
      );
    const scale = instrument.base / 6051.25,
      time = previous.time + 60;
    let price = previous.close;
    const trades: Trade[] = Array.from({ length: 13 }, (_, j) => {
      price = roundTick(
        price + (random() - 0.48) * scale * 1.6,
        instrument.tick,
      );
      return {
        time: time + j * 4,
        price,
        size: 20 + Math.floor(random() * 180),
        side: random() > 0.49 ? "buy" : "sell",
      };
    });
    trades[0].price = previous.close;
    const buy = trades
        .filter((t) => t.side === "buy")
        .reduce((s, t) => s + t.size, 0),
      sell = trades
        .filter((t) => t.side === "sell")
        .reduce((s, t) => s + t.size, 0);
    data.push({
      time,
      open: previous.close,
      close: trades.at(-1)!.price,
      high: Math.max(...trades.map((t) => t.price)),
      low: Math.min(...trades.map((t) => t.price)),
      volume: buy + sell,
      buy,
      sell,
      delta: buy - sell,
      cvd: previous.cvd + buy - sell,
      trades,
    });
  }
  return data;
}
export function marketCandles(
  symbol: string,
  day: number,
  cursor: number,
  tradeCount = 13,
): Candle[] {
  const data = session(symbol, day, cursor),
    visible = data.slice(0, Math.max(1, cursor));
  if (tradeCount >= 13) return visible;
  const full = visible.at(-1)!,
    trades = full.trades.slice(0, Math.max(1, tradeCount));
  const buy = trades
      .filter((t) => t.side === "buy")
      .reduce((s, t) => s + t.size, 0),
    sell = trades
      .filter((t) => t.side === "sell")
      .reduce((s, t) => s + t.size, 0);
  visible[visible.length - 1] = {
    ...full,
    trades,
    close: trades.at(-1)!.price,
    high: Math.max(...trades.map((t) => t.price)),
    low: Math.min(...trades.map((t) => t.price)),
    buy,
    sell,
    volume: buy + sell,
    delta: buy - sell,
    cvd: (visible.at(-2)?.cvd || 0) + buy - sell,
  };
  return visible;
}
export function aggregate(candles: Candle[], minutes: number): Candle[] {
  const out: Candle[] = [];
  for (let i = 0; i < candles.length; i += minutes) {
    const c = candles.slice(i, i + minutes),
      f = c[0],
      l = c.at(-1)!;
    out.push({
      time: f.time,
      open: f.open,
      close: l.close,
      high: Math.max(...c.map((v) => v.high)),
      low: Math.min(...c.map((v) => v.low)),
      volume: c.reduce((s, v) => s + v.volume, 0),
      buy: c.reduce((s, v) => s + v.buy, 0),
      sell: c.reduce((s, v) => s + v.sell, 0),
      delta: c.reduce((s, v) => s + v.delta, 0),
      cvd: l.cvd,
      trades: c.flatMap((v) => v.trades),
    });
  }
  return out;
}
export function levels(
  instrument: Instrument,
  spot = instrument.base,
  expiry = 0,
) {
  if (instrument.options) {
    const chain = optionsChain(instrument, spot, expiry),
      ordered = [...chain].sort((a, b) => a.strike - b.strike);
    const call = chain.reduce((a, b) => (b.coi > a.coi ? b : a)).strike,
      put = chain.reduce((a, b) => (b.poi > a.poi ? b : a)).strike;
    let flip = instrument.base;
    for (let i = 1; i < ordered.length; i++) {
      const a = ordered[i - 1],
        b = ordered[i];
      if (a.gex <= 0 && b.gex >= 0) {
        flip = a.strike + ((b.strike - a.strike) * -a.gex) / (b.gex - a.gex);
        break;
      }
    }
    return { call, put, flip: roundTick(flip, instrument.tick) };
  }
  const k = instrument.base / 6051.25;
  return {
    call: roundTick(6080 * k, instrument.tick),
    flip: roundTick(6040 * k, instrument.tick),
    put: roundTick(6000 * k, instrument.tick),
  };
}
export function book(instrument: Instrument, price: number, time: number) {
  return Array.from({ length: 21 }, (_, i) => ({
    price: roundTick(price + (10 - i) * instrument.tick, instrument.tick),
    bid:
      i >= 10
        ? restingQuantity(
            instrument,
            price,
            time,
            roundTick(price + (10 - i) * instrument.tick, instrument.tick),
          )
        : 0,
    ask:
      i < 10
        ? restingQuantity(
            instrument,
            price,
            time,
            roundTick(price + (10 - i) * instrument.tick, instrument.tick),
          )
        : 0,
  }));
}
function restingQuantity(
  instrument: Instrument,
  spot: number,
  time: number,
  level: number,
) {
  const minute = (time - 1773651600) / 60,
    scale = instrument.base / 6051.25,
    seed = Math.round(level / instrument.tick);
  const random = rng(seed * 31 + Math.floor(time / 4));
  let quantity =
    18 +
    random() * 45 +
    450 *
      Math.exp(-Math.abs(level - spot) / Math.max(instrument.tick, 4 * scale));
  for (let j = 0; j < 7; j++) {
    const epoch = Math.floor((minute + j * 17) / (32 + j * 7));
    const center =
      instrument.base +
      (-48 +
        j * 17 +
        Math.sin(minute * 0.014 + j * 2) * 12 +
        Math.sin(epoch * 1.7 + j) * 5) *
        scale;
    const life = 0.15 + 0.85 * Math.sin((minute + j * 13) / (22 + j * 4)) ** 2;
    quantity +=
      Math.exp(
        -Math.pow((level - center) / (scale * (0.8 + (j % 3) * 0.5)), 2),
      ) *
      (900 + j * 160) *
      life;
  }
  return Math.floor(quantity);
}
export function liquidityBook(
  instrument: Instrument,
  price: number,
  time: number,
  min: number,
  max: number,
  step: number,
) {
  const rows = [];
  for (
    let p = roundTick(min, step);
    p <= max;
    p = Number((p + step).toFixed(4))
  ) {
    let bid = 0,
      ask = 0;
    const start = roundTick(
        p - step / 2 + instrument.tick / 2,
        instrument.tick,
      ),
      ticks = Math.max(1, Math.round(step / instrument.tick));
    for (let t = 0; t < ticks; t++) {
      const level = roundTick(start + t * instrument.tick, instrument.tick),
        quantity = restingQuantity(instrument, price, time, level);
      if (level <= price) bid += quantity;
      else ask += quantity;
    }
    rows.push({
      price: p,
      bid,
      ask,
    });
  }
  return rows;
}
export function footprint(
  candle: Candle,
  instrument: Instrument,
  priceStep?: number,
) {
  const step =
    priceStep ||
    instrument.tick *
      Math.max(1, Math.ceil((candle.high - candle.low) / instrument.tick / 6));
  const rows = new Map<number, { price: number; bid: number; ask: number }>();
  for (const t of candle.trades) {
    const p = roundTick(t.price, step);
    const row = rows.get(p) || { price: p, bid: 0, ask: 0 };
    row[t.side === "buy" ? "ask" : "bid"] += t.size;
    rows.set(p, row);
  }
  return [...rows.values()].sort((a, b) => b.price - a.price);
}
export function volumeProfile(candles: Candle[], instrument: Instrument) {
  const trades = candles.flatMap((c) => c.trades);
  if (!trades.length) return [];
  const min = Math.min(...trades.map((t) => t.price)),
    max = Math.max(...trades.map((t) => t.price));
  const step =
    instrument.tick *
    Math.max(1, Math.ceil((max - min) / instrument.tick / 48));
  const rows = new Map<number, number>();
  for (const t of trades) {
    const p = roundTick(t.price, step);
    rows.set(p, (rows.get(p) || 0) + t.size);
  }
  return [...rows.entries()]
    .map(([price, volume]) => ({ price, volume }))
    .sort((a, b) => b.price - a.price);
}
export function profileLevels(candles: Candle[], instrument: Instrument) {
  const rows = volumeProfile(candles, instrument);
  if (!rows.length)
    return { poc: instrument.base, vah: instrument.base, val: instrument.base };
  const center = rows.reduce(
    (best, row, i) => (row.volume > rows[best].volume ? i : best),
    0,
  );
  let high = center,
    low = center,
    total = rows[center].volume;
  const target = rows.reduce((s, r) => s + r.volume, 0) * 0.7;
  while (total < target && (high > 0 || low < rows.length - 1)) {
    const upper = high > 0 ? rows[high - 1].volume : -1;
    const lower = low < rows.length - 1 ? rows[low + 1].volume : -1;
    if (upper >= lower) total += rows[--high].volume;
    else total += rows[++low].volume;
  }
  return {
    poc: rows[center].price,
    vah: rows[high].price,
    val: rows[low].price,
  };
}
export function tpoProfile(candles: Candle[], instrument: Instrument) {
  const profile = volumeProfile(candles, instrument);
  if (!profile.length) return [];
  const step =
    profile.length > 1
      ? Math.abs(profile[0].price - profile[1].price)
      : instrument.tick;
  return profile.map((row) => {
    const periods = new Set<number>();
    for (const c of candles) {
      if (c.high >= row.price - step / 2 && c.low <= row.price + step / 2)
        periods.add(Math.floor((c.time - candles[0].time) / 1800));
    }
    return {
      ...row,
      letters: [...periods]
        .map((i) => String.fromCharCode(65 + (i % 26)))
        .join(""),
    };
  });
}
export function vwap(candles: Candle[]) {
  const trades = candles.flatMap((c) => c.trades);
  return (
    trades.reduce((s, t) => s + t.price * t.size, 0) /
    Math.max(
      1,
      trades.reduce((s, t) => s + t.size, 0),
    )
  );
}
export function optionsChain(
  instrument: Instrument,
  price: number,
  expiry: number,
) {
  if (!instrument.options) return [];
  const step = roundTick((instrument.base / 6051.25) * 10, instrument.tick),
    center = roundTick(instrument.base, step),
    days = [7, 14, 35][expiry];
  return Array.from({ length: 13 }, (_, i) => {
    const strike = roundTick(center + (6 - i) * step, instrument.tick),
      distance = (strike - price) / step,
      timeValue =
        Math.sqrt(days / 365) *
        price *
        0.018 *
        Math.exp(-Math.abs(distance) * 0.2),
      call = Math.max(0, price - strike) + timeValue,
      put = Math.max(0, strike - price) + timeValue,
      random = rng(Math.round(strike / instrument.tick) * 51 + expiry * 7);
    const k = instrument.base / 6051.25;
    const coi = Math.floor(
        3000 +
          19000 *
            Math.exp(
              -Math.pow(
                (strike - instrument.base - (28 + expiry * 5) * k) / (25 * k),
                2,
              ),
            ) +
          random() * 1800,
      ),
      poi = Math.floor(
        3000 +
          21000 *
            Math.exp(
              -Math.pow(
                (strike - instrument.base + (46 + expiry * 3) * k) / (29 * k),
                2,
              ),
            ) +
          random() * 1800,
      ),
      gamma =
        (0.002 * Math.exp((-distance * distance) / 12)) / Math.sqrt(days / 7);
    return {
      strike,
      call,
      put,
      coi,
      poi,
      iv: 16.8 + Math.abs(distance) * 0.42 + expiry * 0.3,
      delta: 1 / (1 + Math.exp(distance * 0.7)),
      gamma,
      gex: (coi - poi) * gamma * instrument.multiplier * price * price * 0.01,
      volume: Math.floor(300 + random() * 8000),
    };
  });
}
export function risk(
  entry: number,
  stop: number,
  target: number,
  multiplier: number,
  qty: number,
  budget: number,
) {
  const points = Math.abs(entry - stop),
    reward = Math.abs(target - entry);
  return {
    points,
    reward,
    ratio: points > 0 ? reward / points : 0,
    loss: points * multiplier * qty,
    profit: reward * multiplier * qty,
    size: points > 0 ? Math.floor(budget / (points * multiplier)) : 0,
    valid:
      [entry, stop, target, multiplier, qty, budget].every(Number.isFinite) &&
      entry > 0 &&
      stop > 0 &&
      target > 0 &&
      qty > 0 &&
      Number.isInteger(qty) &&
      budget >= 0 &&
      ((stop < entry && target > entry) || (stop > entry && target < entry)),
  };
}
export const fmt = (value: number, digits = 2) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
export const compact = (value: number) =>
  Math.abs(value) >= 1e9
    ? `${(value / 1e9).toFixed(2)}B`
    : Math.abs(value) >= 1e6
      ? `${(value / 1e6).toFixed(1)}M`
      : Math.abs(value) >= 1e3
        ? `${(value / 1e3).toFixed(1)}K`
        : fmt(value, 0);
export const timeLabel = (time: number) =>
  new Date(time * 1000).toISOString().slice(11, 16);
