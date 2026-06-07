// SuperTrend calculation matching TradingView Pine Script logic
// Parameters: atrPeriod=10, factor=3.0

function calcATR(candles, period) {
  const trs = [];
  for (let i = 1; i < candles.length; i++) {
    const high = candles[i].high;
    const low  = candles[i].low;
    const prev = candles[i - 1].close;
    trs.push(Math.max(high - low, Math.abs(high - prev), Math.abs(low - prev)));
  }
  // RMA (Wilder's smoothing) — same as Pine ta.atr
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  const result = new Array(period).fill(null);
  result.push(atr);
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    result.push(atr);
  }
  return result; // index matches candles[1..]
}

export function calcSuperTrend(candles, period = 10, factor = 3.0) {
  const atrs = calcATR(candles, period);
  const results = [];

  let prevUpper = null;
  let prevLower = null;
  let prevDir   = 1; // 1 = bear, -1 = bull (Pine convention)
  let prevST    = null;

  for (let i = 1; i < candles.length; i++) {
    const atr  = atrs[i - 1]; // atrs starts at candles[1]
    if (atr === null) { results.push({ st: null, dir: 1 }); continue; }

    const hl2  = (candles[i].high + candles[i].low) / 2;
    const close = candles[i].close;

    let upper = hl2 + factor * atr;
    let lower = hl2 - factor * atr;

    if (prevLower !== null) {
      lower = (lower > prevLower || candles[i - 1].close < prevLower) ? lower : prevLower;
      upper = (upper < prevUpper || candles[i - 1].close > prevUpper) ? upper : prevUpper;
    }

    let dir;
    if (prevST === null) {
      dir = 1;
    } else if (prevST === prevUpper) {
      dir = close > upper ? -1 : 1;
    } else {
      dir = close < lower ? 1 : -1;
    }

    const st = dir === -1 ? lower : upper;
    results.push({ st, dir, upper, lower });

    prevUpper = upper;
    prevLower = lower;
    prevDir   = dir;
    prevST    = st;
  }

  return results;
}
