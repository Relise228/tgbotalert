import 'dotenv/config';
import { initBot, sendSignal } from './src/telegram.js';

initBot(process.env.TELEGRAM_BOT_TOKEN);

await sendSignal(process.env.TELEGRAM_CHAT_ID, {
  type:     'SHORT',
  symbol:   'BTCUSDT',
  entry:    61327.50,
  sl:       63841.20,
  tp:       55054.00,
  slPct:    '4.10',
  tpPct:    '10.25',
  dailyDir: '▼ BEAR',
  rsi:      42.3,
});

console.log('done');
process.exit(0);
