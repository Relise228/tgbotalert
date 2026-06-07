import TelegramBot from 'node-telegram-bot-api';

let bot;

export function initBot(token) {
  bot = new TelegramBot(token);
  console.log('[TG] bot initialized');
}

export async function sendSignal(chatId, signal) {
  const { type, symbol, entry, sl, tp, slPct, tpPct, dailyDir, rsi } = signal;

  const emoji    = type === 'LONG' ? '🟢' : '🔴';
  const dirEmoji = type === 'LONG' ? '▲' : '▼';

  const POSITION = 30;
  const slUSD = (POSITION * parseFloat(slPct) / 100).toFixed(2);
  const tpUSD = (POSITION * parseFloat(tpPct) / 100).toFixed(2);
  const rr    = (parseFloat(tpPct) / parseFloat(slPct)).toFixed(2);

  const msg = [
    `${emoji} <b>${dirEmoji} ${type} сигнал — ${symbol} 4H</b>`,
    ``,
    `Entry:  <code>${entry.toFixed(2)}</code>`,
    `SL:     <code>${sl.toFixed(2)}</code>  (-${slPct}%)  <b>-$${slUSD}</b>`,
    `TP:     <code>${tp.toFixed(2)}</code>  (+${tpPct}%)  <b>+$${tpUSD}</b>`,
    `RR:     <b>1:${rr}</b>`,
    ``,
    `Daily: ${dailyDir}  |  RSI: ${rsi.toFixed(1)}`,
    ``,
    `⚠️ Вхід після закриття 4H бару`,
  ].join('\n');

  await bot.sendMessage(chatId, msg, { parse_mode: 'HTML' });
  console.log(`[TG] sent ${type} signal`);
}

export async function sendMessage(chatId, text) {
  await bot.sendMessage(chatId, text, { parse_mode: 'HTML' });
}
