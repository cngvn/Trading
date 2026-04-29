import { TechnicalIndicators } from './indicators.js';
import { PatternRecognition } from './patterns.js';
import { MLPredictor } from './ml-predictor.js';

export class SignalGenerator {
  constructor() {
    this.indicators = new TechnicalIndicators();
    this.patterns = new PatternRecognition();
    this.ml = new MLPredictor();
    this.minConfidence = parseFloat(process.env.MIN_CONFIDENCE) || 0.6;
  }

  calculateCompositeScore(signals) {
    const weights = {
      rsi: 0.15,
      macd: 0.15,
      stochastic: 0.1,
      pattern: 0.2,
      trend: 0.15,
      ml: 0.25
    };

    let score = 0;
    let totalWeight = 0;

    for (const [type, signal] of Object.entries(signals)) {
      if (!signal) continue;
      const weight = weights[type] || 0.1;
      const signalValue = signal.strength || signal.confidence || 0;
      const direction = signal.type === 'BULLISH' || signal.prediction === 'BUY' ? 1 : -1;
      score += direction * signalValue * weight;
      totalWeight += weight;
    }

    return score / (totalWeight || 1);
  }

  generateSignal(symbol, candles) {
    if (candles.length < 20) {
      return {
        symbol,
        signal: 'HOLD',
        confidence: 0,
        reason: 'Insufficient data',
        timestamp: Date.now()
      };
    }

    const prices = candles.map(c => c.close);
    const highs = candles.map(c => c.high);
    const lows = candles.map(c => c.low);

    const techAnalysis = this.indicators.analyze(prices, highs, lows, prices);
    const patternAnalysis = this.patterns.analyze(candles);
    const mlPrediction = this.ml.predict(prices);

    const signals = {
      rsi: techAnalysis.signals.rsi,
      macd: techAnalysis.signals.macd,
      stochastic: techAnalysis.signals.stochastic,
      pattern: patternAnalysis.pattern ? {
        strength: patternAnalysis.pattern.reliability,
        type: patternAnalysis.pattern.type.includes('BULLISH') ? 'BULLISH' : 'BEARISH'
      } : null,
      trend: {
        strength: patternAnalysis.trend.strength,
        type: patternAnalysis.trend.trend === 'UPTREND' ? 'BULLISH' :
                patternAnalysis.trend.trend === 'DOWNTREND' ? 'BEARISH' : 'NEUTRAL'
      },
      ml: {
        confidence: parseFloat(mlPrediction.confidence),
        prediction: mlPrediction.prediction
      }
    };

    const compositeScore = this.calculateCompositeScore(signals);
    const confidence = Math.abs(compositeScore);

    let signal = 'HOLD';
    if (confidence >= this.minConfidence) {
      signal = compositeScore > 0 ? 'BUY' : 'SELL';
    }

    const reasons = [];
    if (signals.rsi.strength > 0) reasons.push(`RSI: ${signals.rsi.signal}`);
    if (signals.macd.strength > 0) reasons.push(`MACD: ${signals.macd.signal}`);
    if (patternAnalysis.pattern) reasons.push(`Pattern: ${patternAnalysis.pattern.pattern}`);
    reasons.push(`Trend: ${patternAnalysis.trend.trend}`);
    reasons.push(`ML: ${mlPrediction.prediction}`);

    return {
      symbol,
      signal,
      confidence: confidence.toFixed(2),
      compositeScore: compositeScore.toFixed(3),
      reasons,
      details: {
        technical: techAnalysis,
        patterns: patternAnalysis,
        ml: mlPrediction,
        supportResistance: patternAnalysis.supportResistance
      },
      timestamp: Date.now(),
      currentPrice: prices[prices.length - 1]
    };
  }

  async analyzeMultiple(marketData) {
    const results = {};
    for (const [symbol, candles] of Object.entries(marketData)) {
      results[symbol] = this.generateSignal(symbol, candles);
    }
    return results;
  }

  getHighConfidenceSignals(signals, threshold = 0.7) {
    return Object.entries(signals)
      .filter(([_, s]) => parseFloat(s.confidence) >= threshold)
      .map(([symbol, signal]) => ({ symbol, ...signal }));
  }
}
