import dotenv from 'dotenv';
dotenv.config();

import { DiscordTradingBot } from './bots/discord-bot.js';
import { TelegramTradingBot } from './bots/telegram-bot.js';
import { SignalGenerator } from './analyzers/signal-generator.js';
import { MarketDataFetcher } from './fetchers/market-data.js';

async function runCLI() {
  const args = process.argv.slice(2);
  const command = args[0];

  const fetcher = new MarketDataFetcher();
  const generator = new SignalGenerator();

  if (command === 'cli' || command === '--cli') {
    console.log('🔍 Trading Analysis Bot - CLI Mode\n');

    const symbols = {
      crypto: ['BTCUSDT', 'ETHUSDT'],
      stocks: ['AAPL', 'GOOGL'],
      forex: ['EUR/USD']
    };

    for (const [market, syms] of Object.entries(symbols)) {
      console.log(`\n📊 ${market.toUpperCase()}`);
      console.log('='.repeat(40));

      for (const symbol of syms) {
        const candles = await fetcher.fetchPrices(market, [symbol]);
        if (!candles[symbol]?.length) continue;

        const signal = generator.generateSignal(symbol, candles[symbol]);
        const confidence = (parseFloat(signal.confidence) * 100).toFixed(0);
        const emoji = signal.signal === 'BUY' ? '🟢' : signal.signal === 'SELL' ? '🔴' : '🟡';

        console.log(`\n${emoji} ${symbol}: ${signal.signal} (${confidence}% confidence)`);
        console.log(`   Price: $${signal.currentPrice?.toFixed(2)}`);
        console.log(`   Analysis: ${signal.reasons.slice(0, 2).join(', ')}`);
      }
    }

    console.log('\n✅ Analysis complete');
    process.exit(0);
  }

  if (command === 'discord') {
    console.log('🚀 Starting Discord bot...');
    const bot = new DiscordTradingBot();
    await bot.start();
    return;
  }

  if (command === 'telegram') {
    console.log('🚀 Starting Telegram bot...');
    const bot = new TelegramTradingBot();
    await bot.start();
    return;
  }

  if (command === 'both') {
    console.log('🚀 Starting Discord and Telegram bots...');
    const discordBot = new DiscordTradingBot();
    const telegramBot = new TelegramTradingBot();
    await Promise.all([discordBot.start(), telegramBot.start()]);
    return;
  }

  console.log(`
🤖 Trading Analysis Bot

Usage:
  npm start              - Show this help
  npm start -- cli       - Run one-time analysis in CLI mode
  npm start -- discord   - Start Discord bot
  npm start -- telegram  - Start Telegram bot
  npm start -- both      - Start both bots

Environment Variables Required:
  DISCORD_BOT_TOKEN      - Discord bot token
  DISCORD_CHANNEL_ID     - Discord channel ID
  TELEGRAM_BOT_TOKEN     - Telegram bot token
  TELEGRAM_CHAT_ID       - Telegram chat ID
  ALPHA_VANTAGE_KEY      - Stock data API key

Copy .env.example to .env and fill in your keys.
  `);
}

runCLI().catch(console.error);
