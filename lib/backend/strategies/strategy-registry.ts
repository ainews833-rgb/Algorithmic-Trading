import { Signal, SignalAction, StrategyDefinition } from '@/lib/types/trading';

export interface MarketBar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IStrategy {
  id: string;
  name: string;
  description: string;
  defaultTimeframe: string;
  evaluate(bars: MarketBar[], parameters: Record<string, any>): {
    action: SignalAction;
    entryPrice: number;
    stopLoss?: number;
    target?: number;
    reason: string;
  } | null;
}

/**
 * EMA 9 / 21 Cross Strategy Implementation
 */
export class EmaCrossStrategy implements IStrategy {
  public id = 'strat_ema_breakout';
  public name = 'EMA 9/21 Dynamic Cross';
  public description = 'Generates signals when 9-period EMA crosses 21-period EMA with ATR volatility stops.';
  public defaultTimeframe = '5m';

  public evaluate(bars: MarketBar[], parameters: Record<string, any>) {
    if (bars.length < 25) return null;

    const fastPeriod = Number(parameters.fastEma || 9);
    const slowPeriod = Number(parameters.slowEma || 21);

    const closes = bars.map((b) => b.close);
    const fastEma = this.calcEma(closes, fastPeriod);
    const slowEma = this.calcEma(closes, slowPeriod);

    const len = closes.length;
    const currentFast = fastEma[len - 1];
    const prevFast = fastEma[len - 2];
    const currentSlow = slowEma[len - 1];
    const prevSlow = slowEma[len - 2];
    const currentClose = closes[len - 1];

    // Bullish Crossover
    if (prevFast <= prevSlow && currentFast > currentSlow) {
      const stopLoss = Number((currentClose * 0.985).toFixed(2)); // 1.5% SL
      const target = Number((currentClose * 1.03).toFixed(2));    // 3.0% Target (1:2 RR)
      return {
        action: 'BUY' as SignalAction,
        entryPrice: currentClose,
        stopLoss,
        target,
        reason: `EMA Bullish Cross (${fastPeriod} crossed above ${slowPeriod})`,
      };
    }

    // Bearish Crossover (Exit or Short)
    if (prevFast >= prevSlow && currentFast < currentSlow) {
      const stopLoss = Number((currentClose * 1.015).toFixed(2));
      const target = Number((currentClose * 0.97).toFixed(2));
      return {
        action: 'SELL' as SignalAction,
        entryPrice: currentClose,
        stopLoss,
        target,
        reason: `EMA Bearish Cross (${fastPeriod} crossed below ${slowPeriod})`,
      };
    }

    return { action: 'NO_ACTION' as SignalAction, entryPrice: currentClose, reason: 'No crossover condition met' };
  }

  private calcEma(values: number[], period: number): number[] {
    const k = 2 / (period + 1);
    const emaArray: number[] = [];
    let ema = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
    for (let i = 0; i < values.length; i++) {
      if (i < period - 1) {
        emaArray.push(values[i]);
      } else if (i === period - 1) {
        emaArray.push(ema);
      } else {
        ema = values[i] * k + ema * (1 - k);
        emaArray.push(ema);
      }
    }
    return emaArray;
  }
}

/**
 * Opening Range Breakout (ORB) Strategy Implementation
 */
export class OrbStrategy implements IStrategy {
  public id = 'strat_orb_930';
  public name = 'Opening Range Breakout (ORB)';
  public description = 'Captures the high or low expansion of the initial 15-minute trading range.';
  public defaultTimeframe = '15m';

  public evaluate(bars: MarketBar[], parameters: Record<string, any>) {
    if (bars.length < 4) return null;

    const openingBar = bars[0];
    const currentBar = bars[bars.length - 1];

    if (currentBar.close > openingBar.high) {
      const sl = openingBar.low;
      const target = currentBar.close + (currentBar.close - sl) * 1.8;
      return {
        action: 'BUY' as SignalAction,
        entryPrice: currentBar.close,
        stopLoss: Number(sl.toFixed(2)),
        target: Number(target.toFixed(2)),
        reason: `ORB High Breakout: Price ${currentBar.close} crossed 15m Range High ${openingBar.high}`,
      };
    }

    if (currentBar.close < openingBar.low) {
      const sl = openingBar.high;
      const target = currentBar.close - (sl - currentBar.close) * 1.8;
      return {
        action: 'SELL' as SignalAction,
        entryPrice: currentBar.close,
        stopLoss: Number(sl.toFixed(2)),
        target: Number(target.toFixed(2)),
        reason: `ORB Low Breakdown: Price ${currentBar.close} broke below 15m Range Low ${openingBar.low}`,
      };
    }

    return { action: 'NO_ACTION' as SignalAction, entryPrice: currentBar.close, reason: 'Within Opening Range' };
  }
}

/**
 * Strategy Registry
 */
export class StrategyRegistry {
  private static strategies: Map<string, IStrategy> = new Map([
    ['strat_ema_breakout', new EmaCrossStrategy()],
    ['strat_orb_930', new OrbStrategy()],
  ]);

  public static register(strategy: IStrategy) {
    this.strategies.set(strategy.id, strategy);
  }

  public static get(strategyId: string): IStrategy | undefined {
    return this.strategies.get(strategyId);
  }

  public static getAll(): IStrategy[] {
    return Array.from(this.strategies.values());
  }
}
