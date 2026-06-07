import 'dotenv/config';
import { fetchCandles, subscribeKline } from './src/binance.js';
import { calcSuperTrend } from './src/supertrend.js';
import { calcRSI } from './src/indicators.js';
import { initBot, sendSignal, sendMessage } from './src/telegram.js';

const SYMBOL     = process.env.SYMBOL || 'BTCUSDT';
const BOT_TOKEN  = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID    = process.env.TELEGRAM_CHAT_ID;
const ST_PERIOD  = 10;
const ST_FACTOR  = 3.0;
const RSI_PERIOD = 14;
const SL_MULT    = 1.5;
const TP_RR      = 2.5;

// Candle buffers — keep last 200 closed candles
const candles4h = [];
const candlesD  = [];

let prevDir4h = null;
let prevDirD  = null;
let activeDir = 0; // 1=long, -1=short, 0=flat

function atr(candles, period = 14) {
  const slice = candles.slice(-period - 1);
  if (slice.length < 2) return null;
  let sum = 0;
  for (let i = 1; i < slice.length; i++) {
    sum += Math.max(
      slice[i].high - slice[i].low,
      Math.abs(slice[i].high - slice[i - 1].close),
      Math.abs(slice[i].low  - slice[i - 1].close)
    );
  }
  return sum / (slice.length - 1);
}

function processSignal() {
  if (candles4h.length < 50 || candlesD.length < 30) return;

  const st4h   = calcSuperTrend(candles4h, ST_PERIOD, ST_FACTOR);
  const stD    = calcSuperTrend(candlesD,  ST_PERIOD, ST_FACTOR);
  const closes = candles4h.map(c => c.close);
  const rsi    = calcRSI(closes, RSI_PERIOD);

  const last4h  = st4h.at(-1);
  const prev4h  = st4h.at(-2);
  const lastD   = stD.at(-1);

  if (!last4h || !prev4h || !lastD || rsi === null) return;

  const dir4h     = last4h.dir;   // -1 bull, 1 bear
  const prevDir4hV = prev4h.dir;
  const dirD      = lastD.dir;

  const dailyBull = dirD === -1;
  const dailyBear = dirD === 1;
  const flipBull  = dir4h === -1 && prevDir4hV === 1;
  const flipBear  = dir4h === 1  && prevDir4hV === -1;

  const longSig  = flipBull && dailyBull && rsi > 50;
  const shortSig = flipBear && dailyBear && rsi < 50;

  if (!longSig && !shortSig) return;

  const entry = candles4h.at(-1).close;
  const atrVal = atr(candles4h, 14);
  if (!atrVal) return;

  const sl = longSig ? entry - atrVal * SL_MULT : entry + atrVal * SL_MULT;
  const tp = longSig ? entry + atrVal * SL_MULT * TP_RR : entry - atrVal * SL_MULT * TP_RR;

  const slPct = Math.abs(((sl - entry) / entry) * 100).toFixed(2);
  const tpPct = Math.abs(((tp - entry) / entry) * 100).toFixed(2);

  sendSignal(CHAT_ID, {
    type:     longSig ? 'LONG' : 'SHORT',
    symbol:   SYMBOL,
    entry,
    sl,
    tp,
    slPct,
    tpPct,
    dailyDir: dailyBull ? '▲ BULL' : '▼ BEAR',
    rsi,
  });

  activeDir = longSig ? 1 : -1;
}

async function init() {
  if (!BOT_TOKEN || !CHAT_ID) {
    console.error('Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID in .env');
    process.exit(1);
  }

  initBot(BOT_TOKEN);

  console.log(`[INIT] loading history for ${SYMBOL}...`);

  const hist4h = await fetchCandles(SYMBOL, '4h', 200);
  const histD  = await fetchCandles(SYMBOL, '1d', 100);

  // Only keep closed candles in buffer
  candles4h.push(...hist4h.slice(0, -1));
  candlesD.push(...histD.slice(0, -1));

  console.log(`[INIT] 4H candles: ${candles4h.length}, Daily: ${candlesD.length}`);
  await sendMessage(CHAT_ID, `✅ <b>BTC Signal Bot запущено</b>\nСимвол: ${SYMBOL}\nСтежу за 4H + Daily SuperTrend...`);

  // Subscribe to 4H candles
  subscribeKline(SYMBOL, '4h', (candle) => {
    if (!candle.closed) return; // ignore unfinished candles
    candles4h.push(candle);
    if (candles4h.length > 300) candles4h.shift();
    processSignal();
  });

  // Subscribe to Daily candles
  subscribeKline(SYMBOL, '1d', (candle) => {
    if (!candle.closed) return;
    candlesD.push(candle);
    if (candlesD.length > 200) candlesD.shift();
  });
}

init().catch(console.error);
