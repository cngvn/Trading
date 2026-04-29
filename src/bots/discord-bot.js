import { Client, GatewayIntentBits, EmbedBuilder } from 'discord.js';
import { SignalGenerator } from '../analyzers/signal-generator.js';
import { MarketDataFetcher } from '../fetchers/market-data.js';

export class DiscordTradingBot {
  constructor() {
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
      ]
    });
    this.fetcher = new MarketDataFetcher();
    this.generator = new SignalGenerator();
    this.token = process.env.DISCORD_BOT_TOKEN;
    this.channelId = process.env.DISCORD_CHANNEL_ID;
    this.setupListeners();
  }

  setupListeners() {
    this.client.once('ready', () => {
      console.log(`Discord bot logged in as ${this.client.user.tag}`);
    });

    this.client.on('messageCreate', async (message) => {
      if (message.author.bot) return;

      const prefix = '!';
      if (!message.content.startsWith(prefix)) return;

      const args = message.content.slice(prefix.length).trim().split(/ +/);
      const command = args.shift().toLowerCase();

      switch (command) {
        case 'signal':
          await this.handleSignalCommand(message, args);
          break;
        case 'signals':
          await this.handleSignalsCommand(message);
          break;
        case 'price':
          await this.handlePriceCommand(message, args);
          break;
        case 'help':
          await this.handleHelpCommand(message);
          break;
      }
    });
  }

  async handleSignalCommand(message, args) {
    const [marketType, symbol] = args;

    if (!marketType || !symbol) {
      return message.reply('Usage: `!signal <crypto|stocks|forex> <SYMBOL>`\nExample: `!signal crypto BTCUSDT`');
    }

    await message.channel.sendTyping();

    const candles = await this.fetcher.fetchPrices(marketType, [symbol]);
    if (!candles[symbol] || candles[symbol].length === 0) {
      return message.reply('Could not fetch data for this symbol.');
    }

    const signal = this.generator.generateSignal(symbol, candles[symbol]);
    const embed = this.createSignalEmbed(signal);

    await message.reply({ embeds: [embed] });
  }

  async handleSignalsCommand(message) {
    await message.channel.sendTyping();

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
      return message.reply('No high-confidence signals at the moment.');
    }

    const embeds = highConfidence.map(signal => this.createSignalEmbed(signal));
    await message.reply({ embeds: embeds.slice(0, 10) });
  }

  async handlePriceCommand(message, args) {
    const [marketType, symbol] = args;

    if (!symbol) {
      return message.reply('Usage: `!price <crypto|stocks|forex> <SYMBOL>`');
    }

    const candles = await this.fetcher.fetchPrices(marketType, [symbol]);
    if (!candles[symbol] || candles[symbol].length === 0) {
      return message.reply('Could not fetch price data.');
    }

    const currentPrice = candles[symbol][candles[symbol].length - 1].close;
    const prevPrice = candles[symbol][candles[symbol].length - 2]?.close || currentPrice;
    const change = ((currentPrice - prevPrice) / prevPrice * 100).toFixed(2);

    const embed = new EmbedBuilder()
      .setTitle(`💰 ${symbol} Price`)
      .addFields(
        { name: 'Current Price', value: `$${currentPrice.toFixed(2)}`, inline: true },
        { name: '24h Change', value: `${change > 0 ? '+' : ''}${change}%`, inline: true }
      )
      .setColor(change >= 0 ? 0x00ff00 : 0xff0000)
      .setTimestamp();

    await message.reply({ embeds: [embed] });
  }

  async handleHelpCommand(message) {
    const embed = new EmbedBuilder()
      .setTitle('🤖 Trading Bot Commands')
      .setDescription('Available commands:')
      .addFields(
        { name: '!signal <market> <symbol>', value: 'Get trading signal for a specific asset', inline: false },
        { name: '!signals', value: 'Get all high-confidence signals', inline: false },
        { name: '!price <market> <symbol>', value: 'Get current price', inline: false },
        { name: '!help', value: 'Show this help message', inline: false }
      )
      .setFooter({ text: 'Trading involves risk. Use signals for informational purposes only.' })
      .setColor(0x0099ff)
      .setTimestamp();

    await message.reply({ embeds: [embed] });
  }

  createSignalEmbed(signal) {
    const colors = {
      BUY: 0x00ff00,
      SELL: 0xff0000,
      HOLD: 0xffff00
    };

    const emojis = {
      BUY: '🟢',
      SELL: '🔴',
      HOLD: '🟡'
    };

    const embed = new EmbedBuilder()
      .setTitle(`${emojis[signal.signal]} ${signal.symbol} - ${signal.signal}`)
      .addFields(
        { name: 'Confidence', value: `${(parseFloat(signal.confidence) * 100).toFixed(0)}%`, inline: true },
        { name: 'Price', value: `$${signal.currentPrice?.toFixed(2) || 'N/A'}`, inline: true }
      )
      .addFields({ name: 'Analysis', value: signal.reasons.join('\n'), inline: false })
      .setColor(colors[signal.signal])
      .setTimestamp(new Date(signal.timestamp));

    if (signal.details?.supportResistance) {
      embed.addFields({
        name: 'Support/Resistance',
        value: `Support: $${signal.details.supportResistance.support.toFixed(2)}\nResistance: $${signal.details.supportResistance.resistance.toFixed(2)}`,
        inline: false
      });
    }

    return embed;
  }

  async start() {
    if (!this.token) {
      console.error('Discord bot token not found. Set DISCORD_BOT_TOKEN in .env');
      return;
    }
    await this.client.login(this.token);
  }

  async stop() {
    this.client.destroy();
  }
}
