export class PatternRecognition {
  detectCandlestickPattern(candles) {
    if (candles.length < 2) return null;

    const current = candles[candles.length - 1];
    const prev = candles[candles.length - 2];

    const bodySize = Math.abs(current.close - current.open);
    const range = current.high - current.low;
    const upperShadow = current.high - Math.max(current.open, current.close);
    const lowerShadow = Math.min(current.open, current.close) - current.low;

    const isBullish = current.close > current.open;
    const isBearish = current.close < current.open;

    // Doji
    if (bodySize < range * 0.1) {
      return { pattern: 'DOJI', type: 'NEUTRAL', reliability: 0.6 };
    }

    // Hammer
    if (lowerShadow > bodySize * 2 && upperShadow < bodySize * 0.5) {
      return {
        pattern: 'HAMMER',
        type: isBearish ? 'BULLISH_REVERSAL' : 'BULLISH',
        reliability: 0.7
      };
    }

    // Shooting Star
    if (upperShadow > bodySize * 2 && lowerShadow < bodySize * 0.5) {
      return {
        pattern: 'SHOOTING_STAR',
        type: isBullish ? 'BEARISH_REVERSAL' : 'BEARISH',
        reliability: 0.7
      };
    }

    // Engulfing
    if (prev && current) {
      const prevBody = Math.abs(prev.close - prev.open);
      if (
        isBullish &&
        prev.close < prev.open &&
        current.open < prev.open &&
        current.close > prev.close
      ) {
        return { pattern: 'BULLISH_ENGULFING', type: 'BULLISH_REVERSAL', reliability: 0.8 };
      }
      if (
        isBearish &&
        prev.close > prev.open &&
        current.open > prev.close &&
        current.close < prev.open
      ) {
        return { pattern: 'BEARISH_ENGULFING', type: 'BEARISH_REVERSAL', reliability: 0.8 };
      }
    }

    // Morning Star
    if (candles.length >= 3) {
      const c1 = candles[candles.length - 3];
      const c2 = candles[candles.length - 2];
      const c3 = candles[candles.length - 1];
      const body1 = Math.abs(c1.close - c1.open);
      const body2 = Math.abs(c2.close - c2.open);
      const body3 = Math.abs(c3.close - c3.open);

      if (
        c1.close < c1.open &&
        body2 < body1 * 0.5 &&
        c3.close > c3.open &&
        c3.close > (c1.open + c1.close) / 2
      ) {
        return { pattern: 'MORNING_STAR', type: 'BULLISH_REVERSAL', reliability: 0.75 };
      }
      if (
        c1.close > c1.open &&
        body2 < body1 * 0.5 &&
        c3.close < c3.open &&
        c3.close < (c1.open + c1.close) / 2
      ) {
        return { pattern: 'EVENING_STAR', type: 'BEARISH_REVERSAL', reliability: 0.75 };
      }
    }

    return null;
  }

  findSupportResistance(prices, highs, lows, lookback = 20) {
    const recentHighs = highs.slice(-lookback);
    const recentLows = lows.slice(-lookback);

    const resistance = Math.max(...recentHighs);
    const support = Math.min(...recentLows);

    const currentPrice = prices[prices.length - 1];
    const distanceToResistance = ((resistance - currentPrice) / currentPrice) * 100;
    const distanceToSupport = ((currentPrice - support) / currentPrice) * 100;

    return {
      resistance,
      support,
      distanceToResistance: distanceToResistance.toFixed(2),
      distanceToSupport: distanceToSupport.toFixed(2)
    };
  }

  detectTrend(prices, period = 20) {
    const slice = prices.slice(-period);
    const firstHalf = slice.slice(0, Math.floor(period / 2));
    const secondHalf = slice.slice(Math.floor(period / 2));

    const avgFirst = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

    const change = ((avgSecond - avgFirst) / avgFirst) * 100;

    if (change > 2) return { trend: 'UPTREND', strength: Math.min(change / 5, 1) };
    if (change < -2) return { trend: 'DOWNTREND', strength: Math.min(Math.abs(change) / 5, 1) };
    return { trend: 'SIDEWAYS', strength: 0 };
  }

  analyze(candles) {
    const prices = candles.map(c => c.close);
    const highs = candles.map(c => c.high);
    const lows = candles.map(c => c.low);

    const pattern = this.detectCandlestickPattern(candles);
    const sr = this.findSupportResistance(prices, highs, lows);
    const trend = this.detectTrend(prices);

    return {
      pattern,
      supportResistance: sr,
      trend
    };
  }
}
