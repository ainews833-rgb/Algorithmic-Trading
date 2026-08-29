import { Signal, RiskCheckResult } from '@/lib/types/trading';
import { tradingStore } from '@/lib/backend/database/store';
import { logger } from '@/lib/backend/utils/logger';
import { PositionSizer } from './position-sizer';

/**
 * Pre-Trade Risk Management Engine
 * Rigorous multi-stage validation pipeline protecting capital on every execution.
 */
export class RiskManager {
  public static validateTrade(signal: Signal): RiskCheckResult {
    const store = tradingStore;
    const { riskConfig, systemSettings, dailyStats, positions, orders, paperFunds } = store;

    // Check 1: Kill Switch
    if (systemSettings.isKillSwitchActive) {
      const reason = `EMERGENCY_KILL_SWITCH_ACTIVE: Trading is blocked by emergency kill switch (Reason: ${systemSettings.killSwitchReason || 'Manual kill switch trigger'})`;
      logger.warn('RISK', reason, { signalId: signal.signalId, symbol: signal.symbol });
      return {
        passed: false,
        rejectionCode: 'KILL_SWITCH_ACTIVE',
        rejectionReason: reason,
        calculatedQuantity: 0,
        riskAmount: 0,
        capitalRequired: 0,
        riskRewardRatio: 0,
        details: { killSwitch: true },
      };
    }

    // Check 2: Algo Running Status
    if (!systemSettings.isAlgoRunning) {
      const reason = 'ALGO_DISABLED: Algorithmic engine is paused or turned OFF by user.';
      logger.warn('RISK', reason, { signalId: signal.signalId });
      return {
        passed: false,
        rejectionCode: 'ALGO_OFF',
        rejectionReason: reason,
        calculatedQuantity: 0,
        riskAmount: 0,
        capitalRequired: 0,
        riskRewardRatio: 0,
        details: { isAlgoRunning: false },
      };
    }

    // Check 3: Live Trading Safety Confirmation
    if (systemSettings.tradingMode === 'LIVE' && !systemSettings.liveTradingConfirmed) {
      const reason = 'LIVE_MODE_UNCONFIRMED: Live trading mode is selected but explicit manual confirmation has not been provided.';
      logger.error('RISK', reason, { signalId: signal.signalId });
      return {
        passed: false,
        rejectionCode: 'LIVE_UNCONFIRMED',
        rejectionReason: reason,
        calculatedQuantity: 0,
        riskAmount: 0,
        capitalRequired: 0,
        riskRewardRatio: 0,
        details: { tradingMode: 'LIVE', liveTradingConfirmed: false },
      };
    }

    // Check 4: Trading Session Hours
    if (riskConfig.enforceSessionHours) {
      const now = new Date();
      // Format HH:MM in IST (UTC+5:30) or local
      const currentHours = String(now.getUTCHours() + 5 + Math.floor((now.getUTCMinutes() + 30) / 60)).padStart(2, '0');
      const currentMinutes = String((now.getUTCMinutes() + 30) % 60).padStart(2, '0');
      const currentTimeStr = `${currentHours}:${currentMinutes}`;

      if (currentTimeStr < riskConfig.tradingSessionStart || currentTimeStr > riskConfig.tradingSessionEnd) {
        const reason = `OUTSIDE_TRADING_SESSION: Current time ${currentTimeStr} IST is outside configured session window (${riskConfig.tradingSessionStart} - ${riskConfig.tradingSessionEnd} IST).`;
        logger.warn('RISK', reason, { signalId: signal.signalId, currentTimeStr });
        return {
          passed: false,
          rejectionCode: 'SESSION_HOURS_VIOLATION',
          rejectionReason: reason,
          calculatedQuantity: 0,
          riskAmount: 0,
          capitalRequired: 0,
          riskRewardRatio: 0,
          details: { sessionStart: riskConfig.tradingSessionStart, sessionEnd: riskConfig.tradingSessionEnd },
        };
      }
    }

    // Check 5: Daily Loss Limit Breached
    if (dailyStats.todayPnL <= -riskConfig.maxDailyLoss || dailyStats.isDailyLossLimitBreached) {
      dailyStats.isDailyLossLimitBreached = true;
      const reason = `DAILY_LOSS_LIMIT_REACHED: Today's realized loss (₹${Math.abs(dailyStats.todayPnL).toLocaleString()}) has reached or exceeded the maximum daily loss limit (₹${riskConfig.maxDailyLoss.toLocaleString()}). Trading locked for the day.`;
      logger.error('RISK', reason, { todayPnL: dailyStats.todayPnL, maxDailyLoss: riskConfig.maxDailyLoss });
      return {
        passed: false,
        rejectionCode: 'DAILY_LOSS_EXCEEDED',
        rejectionReason: reason,
        calculatedQuantity: 0,
        riskAmount: 0,
        capitalRequired: 0,
        riskRewardRatio: 0,
        details: { todayPnL: dailyStats.todayPnL, limit: riskConfig.maxDailyLoss },
      };
    }

    // Check 6: Maximum Daily Trades Reached
    if (dailyStats.tradesCount >= riskConfig.maxDailyTrades) {
      dailyStats.isMaxTradesLimitReached = true;
      const reason = `MAX_DAILY_TRADES_REACHED: Daily trade limit reached (${dailyStats.tradesCount}/${riskConfig.maxDailyTrades} trades).`;
      logger.warn('RISK', reason, { tradesCount: dailyStats.tradesCount, maxDailyTrades: riskConfig.maxDailyTrades });
      return {
        passed: false,
        rejectionCode: 'MAX_TRADES_EXCEEDED',
        rejectionReason: reason,
        calculatedQuantity: 0,
        riskAmount: 0,
        capitalRequired: 0,
        riskRewardRatio: 0,
        details: { tradesCount: dailyStats.tradesCount, limit: riskConfig.maxDailyTrades },
      };
    }

    // Check 7: Maximum Consecutive Losses Reached
    if (dailyStats.consecutiveLosses >= riskConfig.maxConsecutiveLosses) {
      dailyStats.isConsecutiveLossLimitReached = true;
      const reason = `CONSECUTIVE_LOSS_LIMIT: Maximum consecutive losses limit reached (${dailyStats.consecutiveLosses}/${riskConfig.maxConsecutiveLosses} consecutive losses). Cool-off triggered.`;
      logger.warn('RISK', reason, { consecutiveLosses: dailyStats.consecutiveLosses });
      return {
        passed: false,
        rejectionCode: 'CONSECUTIVE_LOSS_LIMIT',
        rejectionReason: reason,
        calculatedQuantity: 0,
        riskAmount: 0,
        capitalRequired: 0,
        riskRewardRatio: 0,
        details: { consecutiveLosses: dailyStats.consecutiveLosses },
      };
    }

    // Check 8: Strategy Enabled
    if (signal.strategy) {
      const stratDef = store.strategies.find((s) => s.name.toLowerCase() === signal.strategy.toLowerCase() || s.id === signal.strategy);
      if (stratDef && !stratDef.isEnabled) {
        const reason = `STRATEGY_DISABLED: The strategy '${signal.strategy}' is currently disabled in settings.`;
        logger.warn('RISK', reason, { strategy: signal.strategy });
        return {
          passed: false,
          rejectionCode: 'STRATEGY_DISABLED',
          rejectionReason: reason,
          calculatedQuantity: 0,
          riskAmount: 0,
          capitalRequired: 0,
          riskRewardRatio: 0,
          details: { strategy: signal.strategy },
        };
      }
    }

    // Check 9: Maximum Open Positions Limit (for new entry signals)
    if (signal.action === 'BUY' || signal.action === 'SELL') {
      const activePositionsCount = positions.filter((p) => p.quantity > 0).length;
      if (activePositionsCount >= riskConfig.maxOpenPositions) {
        const reason = `MAX_POSITIONS_REACHED: Maximum open positions limit reached (${activePositionsCount}/${riskConfig.maxOpenPositions} open positions).`;
        logger.warn('RISK', reason, { activePositionsCount, maxOpenPositions: riskConfig.maxOpenPositions });
        return {
          passed: false,
          rejectionCode: 'MAX_POSITIONS_REACHED',
          rejectionReason: reason,
          calculatedQuantity: 0,
          riskAmount: 0,
          capitalRequired: 0,
          riskRewardRatio: 0,
          details: { activePositionsCount, limit: riskConfig.maxOpenPositions },
        };
      }

      // Check for Existing Open Position in the same symbol
      const existingPos = positions.find((p) => p.symbol === signal.symbol && p.quantity > 0);
      if (existingPos) {
        const reason = `EXISTING_POSITION_EXISTS: An open position for ${signal.symbol} already exists (${existingPos.side} ${existingPos.quantity} units). Stacking is disabled.`;
        logger.warn('RISK', reason, { symbol: signal.symbol });
        return {
          passed: false,
          rejectionCode: 'DUPLICATE_POSITION',
          rejectionReason: reason,
          calculatedQuantity: 0,
          riskAmount: 0,
          capitalRequired: 0,
          riskRewardRatio: 0,
          details: { symbol: signal.symbol, existingPositionId: existingPos.positionId },
        };
      }
    }

    // Check 10: Position Sizing and Capital Limits
    const availableFunds = systemSettings.tradingMode === 'LIVE' ? riskConfig.totalTradingCapital : paperFunds.availableBalance;

    const sizeResult = PositionSizer.calculate({
      entryPrice: signal.entry,
      stopLoss: signal.stopLoss,
      target: signal.target,
      explicitQuantity: signal.quantity,
      availableCapital: availableFunds,
      riskConfig,
    });

    if (sizeResult.quantity <= 0) {
      const reason = `INSUFFICIENT_FUNDS: Calculated trade quantity is 0 based on available capital (₹${availableFunds.toLocaleString()}) and entry price ₹${signal.entry}.`;
      logger.warn('RISK', reason, { symbol: signal.symbol, entryPrice: signal.entry });
      return {
        passed: false,
        rejectionCode: 'INSUFFICIENT_FUNDS',
        rejectionReason: reason,
        calculatedQuantity: 0,
        riskAmount: 0,
        capitalRequired: 0,
        riskRewardRatio: sizeResult.riskRewardRatio,
        details: sizeResult,
      };
    }

    // Check 11: Simultaneous Total Exposure Limit
    const currentTotalExposure = positions.reduce((acc, p) => acc + p.quantity * p.currentPrice, 0);
    const newTradeExposure = sizeResult.quantity * signal.entry;

    if (currentTotalExposure + newTradeExposure > riskConfig.maxSimultaneousExposure) {
      const reason = `EXPOSURE_LIMIT_EXCEEDED: Total simultaneous capital exposure would reach ₹${(currentTotalExposure + newTradeExposure).toLocaleString()}, exceeding limit of ₹${riskConfig.maxSimultaneousExposure.toLocaleString()}.`;
      logger.warn('RISK', reason, { currentExposure: currentTotalExposure, newTradeExposure });
      return {
        passed: false,
        rejectionCode: 'EXPOSURE_LIMIT_EXCEEDED',
        rejectionReason: reason,
        calculatedQuantity: sizeResult.quantity,
        riskAmount: sizeResult.riskAmount,
        capitalRequired: sizeResult.capitalRequired,
        riskRewardRatio: sizeResult.riskRewardRatio,
        details: { currentTotalExposure, newTradeExposure, limit: riskConfig.maxSimultaneousExposure },
      };
    }

    // Check 12: Minimum Risk/Reward Ratio Check (if Stop Loss and Target are specified)
    if (signal.stopLoss && signal.target && sizeResult.riskRewardRatio > 0) {
      if (sizeResult.riskRewardRatio < riskConfig.minRiskRewardRatio) {
        const reason = `RISK_REWARD_TOO_LOW: Signal Risk:Reward ratio (1:${sizeResult.riskRewardRatio}) is below configured minimum requirement of 1:${riskConfig.minRiskRewardRatio}.`;
        logger.warn('RISK', reason, { symbol: signal.symbol, rr: sizeResult.riskRewardRatio, minRR: riskConfig.minRiskRewardRatio });
        return {
          passed: false,
          rejectionCode: 'RR_RATIO_TOO_LOW',
          rejectionReason: reason,
          calculatedQuantity: sizeResult.quantity,
          riskAmount: sizeResult.riskAmount,
          capitalRequired: sizeResult.capitalRequired,
          riskRewardRatio: sizeResult.riskRewardRatio,
          details: { riskRewardRatio: sizeResult.riskRewardRatio, minRequired: riskConfig.minRiskRewardRatio },
        };
      }
    }

    // All Risk Checks Passed
    logger.success('RISK', `Pre-trade risk verification PASSED for ${signal.symbol} ${signal.action}. Sized ${sizeResult.quantity} units (₹${sizeResult.capitalRequired.toLocaleString()})`, {
      symbol: signal.symbol,
      quantity: sizeResult.quantity,
      capitalRequired: sizeResult.capitalRequired,
      riskAmount: sizeResult.riskAmount,
      rr: sizeResult.riskRewardRatio,
    });

    return {
      passed: true,
      calculatedQuantity: sizeResult.quantity,
      riskAmount: sizeResult.riskAmount,
      capitalRequired: sizeResult.capitalRequired,
      riskRewardRatio: sizeResult.riskRewardRatio,
      details: sizeResult,
    };
  }
}
