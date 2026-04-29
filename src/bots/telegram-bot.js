import TelegramBot from 'node-telegram-bot-api';
import { SignalGenerator } from '../analyzers/signal-generator.js';
import { MarketDataFetcher } from '../fetchers/market-data.js';

export class TelegramTradingBot {
  constructor() {
    this.token = process.env.TELEGRAM_BOT_TOKEN;
    this.chatId = process.env.TELEGRAM_CHAT_ID;
    this.bot = null;
    this.fetcher = new MarketDataFetcher();
    this.generator = new SignalGenerator();
  }

  setupCommands() {
    const commands = [
      { command: 'signal', description: 'Get trading signal for an asset' },
      { command: 'signals', description: 'Get all high-confidence signals' },
      { command: 'price', description: 'Get current price' },
      { command: 'help', description: 'Show help message' },
      { command: 'start', description: 'Start the bot' }
    ];

    this.bot.setMyCommands(commands);
  }

  setupListeners() {
    this.bot.on('message', async (msg) => {
      const chatId = msg.chat.id;
      const text = msg.text || '';

      if (text.startsWith('/signal')) {
        await this.handleSignalCommand(chatId, text);
      } else if (text.startsWith('/signals')) {
        await this.handleSignalsCommand(chatId);
      } else if (text.startsWith('/price')) {
        await this.handlePriceCommand(chatId, text);
      } else if (text.startsWith('/help')) {
        await this.handleHelpCommand(chatId);
      } else if (text.startsWith('/start')) {
        await this.handleStartCommand(chatId);
      }
    });
  }

  async handleSignalCommand(chatId, text) {
    const args = text.slice('/signal'.length).trim().split(/ +/);
    const [marketType, symbol] = args;

    if (!marketType || !symbol) {
      return this.bot.sendMessage(
        chatId,
        'Usage: /signal <crypto|stocks|forex> <SYMBOL>\nExample: /signal crypto BTCUSDT'
      );
    }

    await this.bot.sendChatAction(chatId, 'typing');

    const candles = await this.fetcher.fetchPrices(marketType, [symbol]);
    if (!candles[symbol] || candles[symbol].length === 0) {
      return this.bot.sendMessage(chatId, 'Could not fetch data for this symbol.');
    }

    const signal = this.generator.generateSignal(symbol, candles[symbol]);
    const message = this.formatSignalMessage(signal);

    await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
  }

  async handleSignalsCommand(chatId) {
    await this.bot.sendChatAction(chatId, 'typing');

    const symbols = {
      crypto: ['BTCUSDT', 'ETHUSDT', 'BNBUSDT'],
      stocks: ['AAPL', 'GOOGL', 'TSLA'],
      forex: ['EURUSD', 'GBPUSD']
    };

    const results = {};
    for (const [market, syms] of Object.entries(symbols)) {
      const data = await this.fetcher.fetchPrices(market, syms);
      for (const [sym, candles] of Object.entries(data)) {
        results[sym] = this.generator.generateSignal(sym, candles);
      }
    }

    const highConfidence = this.generator.getHighConfidenceSignals(results, 0.6);

    if (highConfidence.length === 0) {
      return this.bot.sendMessage(chatId, 'No high-confidence signals at the moment.');
    }

    for (const signal of highConfidence.slice(0, 5)) {
      const message = this.formatSignalMessage(signal);
      await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
    }
  }

  async handlePriceCommand(chatId, text) {
    const args = text.slice('/price'.length).trim().split(/ +/);
    const [marketType, symbol] = args;

    if (!symbol) {
      return this.bot.sendMessage(chatId, 'Usage: /price <crypto|stocks|forex> <SYMBOL>');
    }

    const candles = await this.fetcher.fetchPrices(marketType, [symbol]);
    if (!candles[symbol] || candles[symbol].length === 0) {
      return this.bot.sendMessage(chatId, 'Could not fetch price data.');
    }

    const currentPrice = candles[symbol][candles[symbol].length - 1].close;
    const prevPrice = candles[symbol][candles[symbol].length - 2]?.close || currentPrice;
    const change = ((currentPrice - prevPrice) / prevPrice * 100).toFixed(2);
    const emoji = change >= 0 ? '📈' : '📉';

    const message = `${emoji} *${symbol} Price*\n\nCurrent Price: $${currentPrice.toFixed(2)}\n24h Change: ${change > 0 ? '+' : ''}${change}%`;

    await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
  }

  async handleHelpCommand(chatId) {
    const message = `
🤖 *Trading Bot Help*

*Available Commands:*
/signal <market> <symbol> - Get trading signal
/signals - Get all high-confidence signals
/price <market> <symbol> - Get current price
/help - Show this help

*Examples:*
/signal crypto BTCUSDT
/signal stocks AAPL
/price forex EUR/USD

⚠️ *Disclaimer:* Trading involves risk. Use signals for informational purposes only.
    `.trim();

    await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
  }

  async handleStartCommand(chatId) {
    const message = `
👋 Welcome to the Trading Analysis Bot!

I provide trading signals based on:
📊 Technical Indicators (RSI, MACD, Bollinger Bands)
🕯️ Candlestick Patterns
📈 Trend Analysis
🤖 ML Predictions

Use /help to see available commands.
    `.trim();

    await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
  }

  formatSignalMessage(signal) {
    const emoji = signal.signal === 'BUY' ? '🟢' : signal.signal === 'SELL' ? '🔴' : '🟡';
    const confidence = (parseFloat(signal.confidence) * 100).toFixed(0);

    let message = `${emoji} *${signal.symbol}* - *${signal.signal}*\n\n`;
    message += `📊 Confidence: ${confidence}%\n`;
    message += `💰 Price: $${signal.currentPrice?.toFixed(2) || 'N/A'}\n\n`;
    message += `*Analysis:*\n`;

    signal.reasons.forEach((reason) => {
      message += `• ${reason}\n`;
    });

    if (signal.details?.supportResistance) {
      const sr = signal.details.supportResistance;
      message += `\n*Support/Resistance:*\n`;
      message += `Support: $${sr.support.toFixed(2)}\n`;
      message += `Resistance: $${sr.resistance.toFixed(2)}\n`;
    }

    message += `\n⚠️ Trading involves risk.`;

    return message;
  }

  async start() {
    if (!this.token) {
      console.error('Telegram bot token not found. Set TELEGRAM_BOT_TOKEN in .env');
      return;
    }

    this.bot = new TelegramBot(this.token, { polling: true });
    this.setupCommands();
    this.setupListeners();

    console.log('Telegram bot started');

    if (this.chatId) {
      await this.bot.sendMessage(this.chatId, '🤖 Trading Bot is now online!');
    }
  }

  async stop() {
    if (this.bot) {
      this.bot.stopPolling();
    }
  }
}
