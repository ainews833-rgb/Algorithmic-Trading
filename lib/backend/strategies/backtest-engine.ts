import { BacktestResult, TradeJournalEntry } from '@/lib/types/trading';
import { MarketBar, StrategyRegistry } from './strategy-registry';
import { PaperTradingEngine } from '../broker/paper-engine';

export class BacktestEngine {
  /**
   * Generates realistic synthetic candle series for any symbol
   */
  public static generateSyntheticCandles(symbol: string, basePrice: number, barCount: number = 100): MarketBar[] {
    const bars: MarketBar[] = [];
    let currentPrice = basePrice;
    const now = Date.now();
    const intervalMs = 15 * 60 * 1000; // 15m

    for (let i = barCount; i >= 0; i--) {
      const timeStr = new Date(now - i * intervalMs).toISOString();
      const changePercent = (Math.random() - 0.49) * 0.012; // slight upward drift
      const open = currentPrice;
      const close = Number((open * (1 + changePercent)).toFixed(2));
      const high = Number((Math.max(open, close) * (1 + Math.random() * 0.005)).toFixed(2));
      const low = Number((Math.min(open, close) * (1 - Math.random() * 0.005)).toFixed(2));
      const volume = Math.floor(Math.random() * 50000 + 10000);

      bars.push({ time: timeStr, open, high, low, close, volume });
      currentPrice = close;
    }

    return bars;
  }

  /**
   * Runs a complete backtest simulation
   */
  public static runBacktest(options: {
    strategyId: string;
    symbol: string;
    initialCapital?: number;
    parameters?: Record<string, any>;
    customBars?: MarketBar[];
  }): BacktestResult {
    const { strategyId, symbol, initialCapital = 500000, parameters = {} } = options;
    const strategy = StrategyRegistry.get(strategyId);

    const basePrices: Record<string, number> = {
      RELIANCE: 1450,
      TATAMOTORS: 715,
      INFY: 1840,
      NIFTY: 24850,
      BANKNIFTY: 51200,
      HDFCBANK: 1630,
      TCS: 4150,
    };

    const bars = options.customBars || this.generateSyntheticCandles(symbol, basePrices[symbol.toUpperCase()] || 1000, 120);

    let capital = initialCapital;
    let peakCapital = initialCapital;
    let maxDrawdown = 0;
    let winningTrades = 0;
    let losingTrades = 0;
    let totalGrossProfit = 0;
    let totalGrossLoss = 0;

    const trades: TradeJournalEntry[] = [];
    const equityCurve: { time: string; equity: number; drawdown: number }[] = [];

    equityCurve.push({ time: bars[0].time, equity: capital, drawdown: 0 });

    let inPosition: {
      entryPrice: number;
      entryTime: string;
      stopLoss: number;
      target: number;
      quantity: number;
      direction: 'LONG' | 'SHORT';
    } | null = null;

    // Iterate through historical bars
    for (let i = 25; i < bars.length; i++) {
      const windowBars = bars.slice(0, i + 1);
      const currentBar = bars[i];

      // Check exit if in position
      if (inPosition) {
        let isExit = false;
        let exitPrice = currentBar.close;
        let reason = '';

        if (inPosition.direction === 'LONG') {
          if (currentBar.low <= inPosition.stopLoss) {
            isExit = true;
            exitPrice = inPosition.stopLoss;
            reason = 'Stop Loss Hit';
          } else if (currentBar.high >= inPosition.target) {
            isExit = true;
            exitPrice = inPosition.target;
            reason = 'Target Profit Hit';
          }
        }

        if (isExit) {
          const grossPnL = (exitPrice - inPosition.entryPrice) * inPosition.quantity;
          const charges = PaperTradingEngine.calculateCharges(exitPrice * inPosition.quantity, true);
          const netPnL = Number((grossPnL - charges).toFixed(2));
          capital += netPnL;

          if (netPnL > 0) {
            winningTrades++;
            totalGrossProfit += netPnL;
          } else {
            losingTrades++;
            totalGrossLoss += Math.abs(netPnL);
          }

          const riskPerShare = Math.abs(inPosition.entryPrice - inPosition.stopLoss);
          const rMultiple = riskPerShare > 0 ? Number(((exitPrice - inPosition.entryPrice) / riskPerShare).toFixed(2)) : 0;

          trades.push({
            tradeId: `bt_${trades.length + 1}`,
            date: currentBar.time.split('T')[0],
            symbol,
            exchange: 'NSE',
            strategy: strategy?.name || strategyId,
            direction: inPosition.direction,
            entryPrice: inPosition.entryPrice,
            exitPrice,
            stopLoss: inPosition.stopLoss,
            target: inPosition.target,
            quantity: inPosition.quantity,
            grossPnL: Number(grossPnL.toFixed(2)),
            charges,
            netPnL,
            rMultiple,
            durationMinutes: 45,
            entryTime: inPosition.entryTime,
            exitTime: currentBar.time,
            status: netPnL > 0 ? 'WIN' : 'LOSS',
            reasonForEntry: 'Strategy Signal Trigger',
            reasonForExit: reason,
            tradingMode: 'BACKTEST',
          });

          inPosition = null;
        }
      }

      // Check entry if no position
      if (!inPosition && strategy) {
        const signal = strategy.evaluate(windowBars, parameters);
        if (signal && signal.action === 'BUY') {
          const entryPrice = signal.entryPrice;
          const stopLoss = signal.stopLoss || Number((entryPrice * 0.985).toFixed(2));
          const target = signal.target || Number((entryPrice * 1.03).toFixed(2));
          const riskAmount = capital * 0.01; // 1% risk
          const riskPerShare = Math.max(1, entryPrice - stopLoss);
          const quantity = Math.max(1, Math.floor(riskAmount / riskPerShare));

          inPosition = {
            entryPrice,
            entryTime: currentBar.time,
            stopLoss,
            target,
            quantity,
            direction: 'LONG',
          };
        }
      }

      // Update Equity & Drawdown
      peakCapital = Math.max(peakCapital, capital);
      const currentDrawdown = ((peakCapital - capital) / peakCapital) * 100;
      maxDrawdown = Math.max(maxDrawdown, currentDrawdown);

      equityCurve.push({
        time: currentBar.time,
        equity: Number(capital.toFixed(2)),
        drawdown: Number(currentDrawdown.toFixed(2)),
      });
    }

    const totalTrades = winningTrades + losingTrades;
    const winRate = totalTrades > 0 ? Number(((winningTrades / totalTrades) * 100).toFixed(1)) : 0;
    const profitFactor = totalGrossLoss > 0 ? Number((totalGrossProfit / totalGrossLoss).toFixed(2)) : totalGrossProfit > 0 ? 99.9 : 1.0;
    const totalReturnPercent = Number((((capital - initialCapital) / initialCapital) * 100).toFixed(2));

    return {
      strategyName: strategy?.name || strategyId,
      symbol,
      timeframe: strategy?.defaultTimeframe || '15m',
      periodStart: bars[0].time,
      periodEnd: bars[bars.length - 1].time,
      initialCapital,
      finalCapital: Number(capital.toFixed(2)),
      totalReturnPercent,
      totalTrades,
      winningTrades,
      losingTrades,
      winRate,
      profitFactor,
      maxDrawdownPercent: Number(maxDrawdown.toFixed(2)),
      sharpeRatio: Number((totalReturnPercent / (maxDrawdown || 1)).toFixed(2)),
      trades,
      equityCurve,
    };
  }
}
