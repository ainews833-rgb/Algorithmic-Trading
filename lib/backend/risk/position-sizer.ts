import { RiskConfig } from '@/lib/types/trading';

export interface PositionSizeParams {
  entryPrice: number;
  stopLoss?: number;
  target?: number;
  explicitQuantity?: number;
  availableCapital: number;
  riskConfig: RiskConfig;
}

export interface PositionSizeResult {
  quantity: number;
  methodUsed: 'EXPLICIT' | 'PERCENT_RISK' | 'PERCENT_CAPITAL' | 'FIXED_CAPITAL' | 'FIXED_QTY';
  riskAmount: number;
  capitalRequired: number;
  riskPerShare: number;
  riskRewardRatio: number;
  wasCapped: boolean;
  capReason?: string;
}

/**
 * Position Sizing Engine
 * Computes safe quantity based on dynamic risk-reward & capital allocation limits.
 */
export class PositionSizer {
  public static calculate(params: PositionSizeParams): PositionSizeResult {
    const { entryPrice, stopLoss, target, explicitQuantity, availableCapital, riskConfig } = params;

    if (entryPrice <= 0) {
      throw new Error('Entry price must be greater than zero');
    }

    let calculatedQty = 0;
    let methodUsed: PositionSizeResult['methodUsed'] = 'PERCENT_RISK';
    let riskPerShare = 0;
    let riskAmount = 0;

    // Calculate Risk Per Share if SL is provided
    if (stopLoss && stopLoss > 0) {
      riskPerShare = Math.abs(entryPrice - stopLoss);
    }

    // Calculate Risk-Reward Ratio
    let riskRewardRatio = 0;
    if (stopLoss && target && riskPerShare > 0) {
      const rewardPerShare = Math.abs(target - entryPrice);
      riskRewardRatio = Number((rewardPerShare / riskPerShare).toFixed(2));
    }

    // 1. If explicit quantity is provided and valid, prioritize or evaluate it
    if (explicitQuantity && explicitQuantity > 0) {
      calculatedQty = explicitQuantity;
      methodUsed = 'EXPLICIT';
      riskAmount = riskPerShare > 0 ? riskPerShare * calculatedQty : (riskConfig.totalTradingCapital * riskConfig.maxRiskPerTradePercent) / 100;
    } else {
      // Choose sizing method from config
      switch (riskConfig.positionSizingMethod) {
        case 'PERCENT_RISK': {
          methodUsed = 'PERCENT_RISK';
          const maxAllowedRiskAmount = (riskConfig.totalTradingCapital * riskConfig.maxRiskPerTradePercent) / 100;
          riskAmount = Math.min(maxAllowedRiskAmount, riskConfig.maxRiskPerTradeAmount);

          if (riskPerShare > 0) {
            calculatedQty = Math.floor(riskAmount / riskPerShare);
          } else {
            // Fallback to percentage of capital if no SL is provided
            const capitalAllocation = (riskConfig.totalTradingCapital * (riskConfig.percentCapital || 10)) / 100;
            calculatedQty = Math.floor(capitalAllocation / entryPrice);
          }
          break;
        }

        case 'PERCENT_CAPITAL': {
          methodUsed = 'PERCENT_CAPITAL';
          const capitalAllocation = (riskConfig.totalTradingCapital * (riskConfig.percentCapital || 10)) / 100;
          calculatedQty = Math.floor(capitalAllocation / entryPrice);
          riskAmount = riskPerShare > 0 ? riskPerShare * calculatedQty : (riskConfig.totalTradingCapital * riskConfig.maxRiskPerTradePercent) / 100;
          break;
        }

        case 'FIXED_CAPITAL': {
          methodUsed = 'FIXED_CAPITAL';
          const capitalAllocation = Math.min(riskConfig.fixedCapitalAmount, riskConfig.maxCapitalPerTrade);
          calculatedQty = Math.floor(capitalAllocation / entryPrice);
          riskAmount = riskPerShare > 0 ? riskPerShare * calculatedQty : (riskConfig.totalTradingCapital * riskConfig.maxRiskPerTradePercent) / 100;
          break;
        }

        case 'FIXED_QTY':
        default: {
          methodUsed = 'FIXED_QTY';
          calculatedQty = riskConfig.fixedQuantity || 1;
          riskAmount = riskPerShare > 0 ? riskPerShare * calculatedQty : (riskConfig.totalTradingCapital * riskConfig.maxRiskPerTradePercent) / 100;
          break;
        }
      }
    }

    // Minimum 1 quantity
    calculatedQty = Math.max(1, calculatedQty);

    let wasCapped = false;
    let capReason: string | undefined;

    // Limit 1: Max Position Size in Units
    if (calculatedQty > riskConfig.maxPositionSizeUnits) {
      calculatedQty = riskConfig.maxPositionSizeUnits;
      wasCapped = true;
      capReason = `Quantity capped to maximum position size limit (${riskConfig.maxPositionSizeUnits} units)`;
    }

    // Limit 2: Max Capital per trade
    const capitalRequired = calculatedQty * entryPrice;
    if (capitalRequired > riskConfig.maxCapitalPerTrade) {
      calculatedQty = Math.max(1, Math.floor(riskConfig.maxCapitalPerTrade / entryPrice));
      wasCapped = true;
      capReason = `Quantity capped because capital required exceeded max capital per trade limit (₹${riskConfig.maxCapitalPerTrade.toLocaleString()})`;
    }

    // Limit 3: Available Capital in account
    if (calculatedQty * entryPrice > availableCapital) {
      calculatedQty = Math.max(0, Math.floor(availableCapital / entryPrice));
      wasCapped = true;
      capReason = `Quantity capped by available account funds (₹${availableCapital.toLocaleString()})`;
    }

    return {
      quantity: calculatedQty,
      methodUsed,
      riskAmount: Number((riskPerShare * calculatedQty).toFixed(2)),
      capitalRequired: Number((calculatedQty * entryPrice).toFixed(2)),
      riskPerShare: Number(riskPerShare.toFixed(2)),
      riskRewardRatio,
      wasCapped,
      capReason,
    };
  }
}
