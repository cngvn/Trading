export class MLPredictor {
  constructor() {
    this.model = null;
    this.lookback = 10;
  }

  prepareData(prices) {
    const sequences = [];
    const targets = [];

    for (let i = this.lookback; i < prices.length; i++) {
      const seq = prices.slice(i - this.lookback, i).map(p => p / prices[i - this.lookback] - 1);
      sequences.push(seq);
      targets.push(prices[i] > prices[i - 1] ? 1 : 0);
    }

    return { sequences, targets };
  }

  simpleRegression(prices) {
    if (prices.length < this.lookback) {
      return { prediction: 'HOLD', confidence: 0.3, direction: 0 };
    }

    const returns = [];
    for (let i = 1; i < prices.length; i++) {
      returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }

    const recentReturns = returns.slice(-5);
    const avgReturn = recentReturns.reduce((a, b) => a + b, 0) / recentReturns.length;
    const volatility = Math.sqrt(
      recentReturns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / recentReturns.length
    );

    const momentum = avgReturn / (volatility || 0.01);
    const confidence = Math.min(Math.abs(momentum) * 2, 0.85);

    let prediction, direction;
    if (momentum > 0.3) {
      prediction = 'BUY';
      direction = 1;
    } else if (momentum < -0.3) {
      prediction = 'SELL';
      direction = -1;
    } else {
      prediction = 'HOLD';
      direction = 0;
    }

    return {
      prediction,
      confidence: confidence.toFixed(2),
      direction,
      momentum: momentum.toFixed(4),
      volatility: (volatility * 100).toFixed(2) + '%'
    };
  }

  movingAverageCrossover(prices, short = 5, long = 20) {
    if (prices.length < long) {
      return { signal: 'HOLD', confidence: 0.3 };
    }

    const shortMA = prices.slice(-short).reduce((a, b) => a + b, 0) / short;
    const longMA = prices.slice(-long).reduce((a, b) => a + b, 0) / long;

    const crossover = (shortMA - longMA) / longMA;
    const confidence = Math.min(Math.abs(crossover) * 10, 0.8);

    if (crossover > 0.01) {
      return { signal: 'BUY', confidence: confidence.toFixed(2), shortMA, longMA };
    } else if (crossover < -0.01) {
      return { signal: 'SELL', confidence: confidence.toFixed(2), shortMA, longMA };
    }
    return { signal: 'HOLD', confidence: 0.3, shortMA, longMA };
  }

  predict(prices) {
    const regression = this.simpleRegression(prices);
    const maCross = this.movingAverageCrossover(prices);

    const signals = [regression, maCross];
    const buySignals = signals.filter(s => s.prediction === 'BUY' || s.signal === 'BUY').length;
    const sellSignals = signals.filter(s => s.prediction === 'SELL' || s.signal === 'SELL').length;

    let finalPrediction = 'HOLD';
    let avgConfidence = signals.reduce((sum, s) => sum + parseFloat(s.confidence), 0) / signals.length;

    if (buySignals > sellSignals) {
      finalPrediction = 'BUY';
    } else if (sellSignals > buySignals) {
      finalPrediction = 'SELL';
    }

    return {
      prediction: finalPrediction,
      confidence: avgConfidence.toFixed(2),
      details: {
        regression,
        maCross
      }
    };
  }
}
