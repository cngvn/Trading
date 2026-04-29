# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Multi-market trading analysis bot that generates BUY/SELL/HOLD signals using:
- Technical indicators (RSI, MACD, SMA, EMA, Bollinger Bands, Stochastic, ATR, ADX)
- Candlestick pattern recognition (Doji, Hammer, Engulfing, Morning/Evening Star)
- ML-based price predictions (momentum/volatility analysis, MA crossovers)
- Support/resistance level detection and trend analysis

## Commands

```bash
npm install              # Install dependencies
npm start                # Show help
npm start -- cli         # Run one-time analysis (CLI mode)
npm start -- discord     # Start Discord bot
npm start -- telegram    # Start Telegram bot
npm start -- both        # Start both bots
npm run dev              # Run with auto-reload
```

## Architecture

```
src/
├── index.js                  # Entry point, CLI handler
├── analyzers/
│   ├── indicators.js         # TechnicalIndicators class - RSI, MACD, BB, etc.
│   ├── patterns.js           # PatternRecognition class - candlesticks, S/R levels
│   ├── ml-predictor.js       # MLPredictor class - regression, MA crossover
│   └── signal-generator.js   # SignalGenerator - combines all analyses
├── fetchers/
│   └── market-data.js        # MarketDataFetcher - Binance, Alpha Vantage, Forex APIs
└── bots/
    ├── discord-bot.js        # DiscordTradingBot - embed-based UI
    └── telegram-bot.js       # TelegramTradingBot - markdown messages
```

## Signal Generation Flow

1. `MarketDataFetcher.fetchPrices()` retrieves candle data from exchanges
2. `SignalGenerator.generateSignal()` runs three parallel analyses:
   - Technical indicators → RSI, MACD, Stochastic signals
   - Pattern recognition → Candlestick patterns, trend direction
   - ML predictor → Momentum-based prediction
3. Composite score calculated with weighted signals (ML: 25%, Pattern: 20%, others: 55%)
4. Signal emitted if confidence >= `MIN_CONFIDENCE` (default 0.6)

## API Configuration

- **Crypto**: Binance API (no key needed for public klines endpoint)
- **Stocks**: Alpha Vantage (requires `ALPHA_VANTAGE_KEY`)
- **Forex**: exchangerate.host (free tier, no key required)

## Environment Variables

See `.env.example`. Required:
- `DISCORD_BOT_TOKEN`, `DISCORD_CHANNEL_ID` (for Discord)
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (for Telegram)
- `ALPHA_VANTAGE_KEY` (for stock data)
- `MIN_CONFIDENCE` (optional, default 0.6)

## Bot Commands

| Command | Description |
|---------|-------------|
| `!signal` / `/signal` | Get signal for specific asset |
| `!signals` / `/signals` | Get all high-confidence signals |
| `!price` / `/price` | Get current price |
| `!help` / `/help` | Show help |
