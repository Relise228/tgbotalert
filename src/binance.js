import WebSocket from 'ws';

const BASE_REST = 'https://api.binance.com';
const BASE_WS   = 'wss://stream.binance.com:9443/ws';

// Fetch historical closed candles via REST
export async function fetchCandles(symbol, interval, limit = 150) {
  const url = `${BASE_REST}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
  const res  = await fetch(url);
  const data = await res.json();
  return data.map(k => ({
    openTime: k[0],
    open:     parseFloat(k[1]),
    high:     parseFloat(k[2]),
    low:      parseFloat(k[3]),
    close:    parseFloat(k[4]),
    volume:   parseFloat(k[5]),
    closed:   true,
  }));
}

// Subscribe to kline stream; calls onCandle(candle, isClosed)
export function subscribeKline(symbol, interval, onCandle) {
  const stream = `${symbol.toLowerCase()}@kline_${interval}`;
  const ws = new WebSocket(`${BASE_WS}/${stream}`);

  ws.on('open',  () => console.log(`[WS] connected: ${stream}`));
  ws.on('error', (e) => console.error('[WS] error:', e.message));
  ws.on('close', () => {
    console.warn('[WS] disconnected, reconnecting in 5s...');
    setTimeout(() => subscribeKline(symbol, interval, onCandle), 5000);
  });

  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    const k   = msg.k;
    const candle = {
      openTime: k.t,
      open:     parseFloat(k.o),
      high:     parseFloat(k.h),
      low:      parseFloat(k.l),
      close:    parseFloat(k.c),
      volume:   parseFloat(k.v),
      closed:   k.x,
    };
    onCandle(candle);
  });

  return ws;
}
