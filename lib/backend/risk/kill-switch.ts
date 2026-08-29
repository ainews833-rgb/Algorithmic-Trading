import { tradingStore } from '@/lib/backend/database/store';
import { logger } from '@/lib/backend/utils/logger';

export interface KillSwitchTriggerOptions {
  reason: string;
  closePositions?: boolean;
  cancelPendingOrders?: boolean;
  initiatedBy?: string;
}

export class KillSwitchEngine {
  /**
   * Activates Emergency Kill Switch
   */
  public static trigger(options: KillSwitchTriggerOptions): {
    success: boolean;
    message: string;
    closedPositionsCount: number;
    cancelledOrdersCount: number;
  } {
    const store = tradingStore;
    const { systemSettings, positions, orders, dailyStats } = store;

    systemSettings.isKillSwitchActive = true;
    systemSettings.killSwitchActivatedAt = new Date().toISOString();
    systemSettings.killSwitchReason = options.reason;
    systemSettings.isAlgoRunning = false;

    let closedPositionsCount = 0;
    let cancelledOrdersCount = 0;

    // 1. Cancel Pending Orders if requested
    const shouldCancelOrders = options.cancelPendingOrders ?? systemSettings.killSwitchCancelPendingOrdersOnTrigger;
    if (shouldCancelOrders) {
      for (const order of orders) {
        if (order.status === 'ORDER_PENDING' || order.status === 'ORDER_SENT' || order.status === 'ORDER_ACKNOWLEDGED') {
          order.status = 'CANCELLED';
          order.updatedAt = new Date().toISOString();
          order.statusMessage = `Cancelled by Emergency Kill Switch: ${options.reason}`;
          order.executionHistory.push({
            fromStatus: order.status,
            toStatus: 'CANCELLED',
            timestamp: new Date().toISOString(),
            message: `Emergency Kill Switch activated: ${options.reason}`,
          });
          cancelledOrdersCount++;
        }
      }
    }

    // 2. Liquidate / Close Open Positions if requested
    const shouldClosePositions = options.closePositions ?? systemSettings.killSwitchClosePositionsOnTrigger;
    if (shouldClosePositions) {
      const activePositions = [...positions.filter((p) => p.quantity > 0)];
      for (const pos of activePositions) {
        const exitPrice = pos.currentPrice;
        const grossPnL = pos.side === 'LONG' ? (exitPrice - pos.averageEntryPrice) * pos.quantity : (pos.averageEntryPrice - exitPrice) * pos.quantity;
        const charges = Math.round((pos.quantity * exitPrice * 0.0003 + 20) * 100) / 100;
        const netPnL = grossPnL - charges;

        // Record in Trade Journal
        store.tradeJournal.unshift({
          tradeId: `tr_emergency_${Date.now()}_${pos.symbol}`,
          date: new Date().toISOString().split('T')[0],
          symbol: pos.symbol,
          exchange: pos.exchange,
          strategy: pos.strategyName,
          direction: pos.side,
          entryPrice: pos.averageEntryPrice,
          exitPrice,
          stopLoss: pos.stopLoss || 0,
          target: pos.target || 0,
          quantity: pos.quantity,
          grossPnL: Number(grossPnL.toFixed(2)),
          charges,
          netPnL: Number(netPnL.toFixed(2)),
          rMultiple: 0,
          durationMinutes: Math.max(1, Math.round((Date.now() - new Date(pos.entryTime).getTime()) / 60000)),
          entryTime: pos.entryTime,
          exitTime: new Date().toISOString(),
          status: netPnL > 0 ? 'WIN' : netPnL < 0 ? 'LOSS' : 'BREAKEVEN',
          reasonForEntry: 'Previous automated entry',
          reasonForExit: `EMERGENCY_KILL_SWITCH: ${options.reason}`,
          tradingMode: pos.tradingMode,
          tags: ['EMERGENCY_EXIT', 'KILL_SWITCH'],
        });

        // Update Daily Stats & Balance
        dailyStats.todayPnL += netPnL;
        dailyStats.tradesCount += 1;
        if (netPnL > 0) dailyStats.winningTrades += 1;
        else dailyStats.losingTrades += 1;

        if (pos.tradingMode === 'PAPER') {
          store.paperFunds.availableBalance += pos.quantity * exitPrice + netPnL;
          store.paperFunds.utilizedMargin = Math.max(0, store.paperFunds.utilizedMargin - pos.quantity * pos.averageEntryPrice);
        }

        closedPositionsCount++;
      }

      // Clear all active positions
      store.positions = [];
    }

    logger.error('EMERGENCY', `🚨 EMERGENCY KILL SWITCH ACTIVATED! All new orders blocked. Closed ${closedPositionsCount} positions, cancelled ${cancelledOrdersCount} pending orders.`, {
      reason: options.reason,
      initiatedBy: options.initiatedBy || 'USER_UI',
      closedPositionsCount,
      cancelledOrdersCount,
      timestamp: systemSettings.killSwitchActivatedAt,
    });

    return {
      success: true,
      message: `Emergency Kill Switch successfully engaged. Reason: ${options.reason}`,
      closedPositionsCount,
      cancelledOrdersCount,
    };
  }

  /**
   * Disarms Emergency Kill Switch with manual confirmation
   */
  public static reset(confirmationKey: string): { success: boolean; message: string } {
    if (confirmationKey !== 'CONFIRM_RESET_KILL_SWITCH') {
      return {
        success: false,
        message: 'Invalid reset phrase. Must explicitly provide "CONFIRM_RESET_KILL_SWITCH" to re-enable trading.',
      };
    }

    const store = tradingStore;
    store.systemSettings.isKillSwitchActive = false;
    store.systemSettings.killSwitchActivatedAt = undefined;
    store.systemSettings.killSwitchReason = undefined;
    store.systemSettings.isAlgoRunning = true;

    logger.info('EMERGENCY', '✅ Emergency Kill Switch disarmed. Algorithmic trading restored to normal operating state.');

    return {
      success: true,
      message: 'Emergency Kill Switch disarmed successfully. Algorithmic trading is now active.',
    };
  }
}
