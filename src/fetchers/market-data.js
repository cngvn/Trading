import axios from 'axios';

export class MarketDataFetcher {
  constructor() {
    this.binanceBaseUrl = 'https://api.binance.com/api/v3';
    this.alphaVantageKey = process.env.ALPHA_VANTAGE_KEY;
  }

  async fetchCryptoKlines(symbol, interval = '1h', limit = 100) {
    try {
      const response = await axios.get(`${this.binanceBaseUrl}/klines`, {
        params: { symbol, interval, limit }
      });

      return response.data.map(candle => ({
        timestamp: candle[0],
        open: parseFloat(candle[1]),
        high: parseFloat(candle[2]),
        low: parseFloat(candle[3]),
        close: parseFloat(candle[4]),
        volume: parseFloat(candle[5])
      }));
    } catch (error) {
      console.error(`Error fetching crypto data for ${symbol}:`, error.message);
      return [];
    }
  }

  async fetchStockData(symbol) {
    try {
      const response = await axios.get('https://www.alphavantage.co/query', {
        params: {
          function: 'TIME_SERIES_DAILY',
          symbol,
          apikey: this.alphaVantageKey
        }
      });

      const timeSeries = response.data['Time Series (Daily)'];
      if (!timeSeries) return [];

      return Object.entries(timeSeries)
        .slice(0, 100)
        .map(([date, data]) => ({
          timestamp: new Date(date).getTime(),
          open: parseFloat(data['1. open']),
          high: parseFloat(data['2. high']),
          low: parseFloat(data['3. low']),
          close: parseFloat(data['4. close']),
          volume: parseFloat(data['5. volume'])
        }))
        .reverse();
    } catch (error) {
      console.error(`Error fetching stock data for ${symbol}:`, error.message);
      return [];
    }
  }

  async fetchForexData(baseCurrency = 'EUR', quoteCurrency = 'USD') {
    try {
      const pair = `${baseCurrency}${quoteCurrency}`;
      const response = await axios.get(
        `https://www.alphavantage.co/query`, {
          params: {
            function: 'FX_DAILY',
            from_symbol: baseCurrency,
            to_symbol: quoteCurrency,
            apikey: this.alphaVantageKey || 'demo'
          }
        }
      );

      const timeSeries = response.data['Time Series FX (Daily)'];
      if (!timeSeries) return [];

      return Object.entries(timeSeries)
        .slice(0, 100)
        .map(([date, data]) => ({
          timestamp: new Date(date).getTime(),
          open: parseFloat(data['1. open']),
          high: parseFloat(data['2. high']),
          low: parseFloat(data['3. low']),
          close: parseFloat(data['4. close']),
          volume: 1000000
        }))
        .reverse();
    } catch (error) {
      console.error(`Error fetching forex data for ${baseCurrency}/${quoteCurrency}:`, error.message);
      return [];
    }
  }

  async fetchPrices(marketType, symbols) {
    const allData = {};

    for (const symbol of symbols) {
      let candles = [];

      if (marketType === 'crypto') {
        candles = await this.fetchCryptoKlines(symbol);
      } else if (marketType === 'stocks') {
        candles = await this.fetchStockData(symbol);
      } else if (marketType === 'forex') {
        const [base, quote] = symbol.split('/');
        candles = await this.fetchForexData(base, quote);
      }

      if (candles.length > 0) {
        allData[symbol] = candles;
      }
    }

    return allData;
  }

  async getCurrentPrice(marketType, symbol) {
    if (marketType === 'crypto') {
      const candles = await this.fetchCryptoKlines(symbol, '1m', 1);
      return candles[0]?.close || null;
    } else if (marketType === 'stocks') {
      const data = await this.fetchStockData(symbol);
      return data[data.length - 1]?.close || null;
    }
    return null;
  }
}
