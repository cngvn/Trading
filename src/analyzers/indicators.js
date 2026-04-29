import {
  RSI,
  MACD,
  SMA,
  EMA,
  BollingerBands,
  Stochastic,
  ATR,
  ADX
} from 'technicalindicators';

export class TechnicalIndicators {
  calculateRSI(prices, period = 14) {
    const input = { values: prices, period };
    const result = RSI.calculate(input);
    return result[result.length - 1] || 50;
  }

  calculateMACD(prices, fast = 12, slow = 26, signal = 9) {
    const input = { values: prices, fastPeriod: fast, slowPeriod: slow, signalPeriod: signal, simple: false };
    const macdResult = MACD.calculate(input);
    const last = macdResult[macdResult.length - 1];
    return {
      macd: last?.MACD || 0,
      signal: last?.signal || 0,
      histogram: last?.histogram || 0
    };
  }

  calculateSMA(prices, period = 20) {
    const input = { values: prices, period };
    const result = SMA.calculate(input);
    return result[result.length - 1] || prices[prices.length - 1];
  }

  calculateEMA(prices, period = 20) {
    const input = { values: prices, period };
    const result = EMA.calculate(input);
    return result[result.length - 1] || prices[prices.length - 1];
  }

  calculateBollingerBands(prices, period = 20, stdDev = 2) {
    const input = { values: prices, period, stdDev };
    const result = BollingerBands.calculate(input);
    return result[result.length - 1] || { upper: 0, middle: 0, lower: 0 };
  }

  calculateStochastic(highs, lows, closes, kPeriod = 14, dPeriod = 3) {
    try {
      const minRequired = kPeriod + dPeriod;
      if (highs.length < minRequired || lows.length < minRequired || closes.length < minRequired) {
        return { k: 50, d: 50 };
      }
      const input = { high: highs, low: lows, close: closes, kPeriod, dPeriod };
      const result = Stochastic.calculate(input);
      return result[result.length - 1] || { k: 50, d: 50 };
    } catch (e) {
      return { k: 50, d: 50 };
    }
  }

  calculateATR(highs, lows, closes, period = 14) {
    const input = { high: highs, low: lows, close: closes, period };
    const result = ATR.calculate(input);
    return result[result.length - 1] || 0;
  }

  calculateADX(highs, lows, closes, period = 14) {
    const input = { high: highs, low: lows, close: closes, period };
    const result = ADX.calculate(input);
    return result[result.length - 1] || 0;
  }

  getSignal(indicator, type) {
    switch (type) {
      case 'rsi':
        if (indicator < 30) return { signal: 'BUY', strength: 0.8 };
        if (indicator < 40) return { signal: 'BUY', strength: 0.5 };
        if (indicator > 70) return { signal: 'SELL', strength: 0.8 };
        if (indicator > 60) return { signal: 'SELL', strength: 0.5 };
        return { signal: 'HOLD', strength: 0 };
      case 'macd':
        if (indicator.histogram > 0 && indicator.macd > indicator.signal)
          return { signal: 'BUY', strength: 0.6 };
        if (indicator.histogram < 0 && indicator.macd < indicator.signal)
          return { signal: 'SELL', strength: 0.6 };
        return { signal: 'HOLD', strength: 0 };
      case 'bollinger':
        if (indicator.upper === 0) return { signal: 'HOLD', strength: 0 };
        return { signal: 'HOLD', strength: 0 };
      case 'stochastic':
        if (indicator.k < 20 && indicator.d < 20) return { signal: 'BUY', strength: 0.7 };
        if (indicator.k > 80 && indicator.d > 80) return { signal: 'SELL', strength: 0.7 };
        return { signal: 'HOLD', strength: 0 };
      default:
        return { signal: 'HOLD', strength: 0 };
    }
  }

  analyze(prices, highs, lows, closes) {
    const rsi = this.calculateRSI(prices);
    const macd = this.calculateMACD(prices);
    const sma20 = this.calculateSMA(prices, 20);
    const sma50 = this.calculateSMA(prices, 50);
    const ema20 = this.calculateEMA(prices, 20);
    const bb = this.calculateBollingerBands(prices);

    // Ensure arrays have enough data for Stochastic (needs at least 14 periods)
    const minLen = Math.min(highs.length, lows.length, closes.length);
    const sliceStart = Math.max(0, minLen - 100);
    const slicedHighs = highs.slice(sliceStart);
    const slicedLows = lows.slice(sliceStart);
    const slicedCloses = closes.slice(sliceStart);

    const stoch = this.calculateStochastic(slicedHighs, slicedLows, slicedCloses);
    const atr = this.calculateATR(slicedHighs, slicedLows, slicedCloses);
    const adx = this.calculateADX(slicedHighs, slicedLows, slicedCloses);

    return {
      rsi, macd, sma20, sma50, ema20,
      bollinger: bb,
      stochastic: stoch,
      atr, adx,
      signals: {
        rsi: this.getSignal(rsi, 'rsi'),
        macd: this.getSignal(macd, 'macd'),
        stochastic: this.getSignal(stoch, 'stochastic')
      }
    };
  }
}
