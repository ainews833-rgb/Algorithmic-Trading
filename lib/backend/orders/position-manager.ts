import { Position, Order, TradeJournalEntry } from '@/lib/types/trading';
import { tradingStore } from '@/lib/backend/database/store';
import { logger } from '@/lib/backend/utils/logger';
import { PaperTradingEngine } from '@/lib/backend/broker/paper-engine';

export class PositionManager {
  /**
   * Close or partially close a position
   */
  public static closePosition(positionId: string, options?: { quantityToClose?: number; reason?: string }): {
    success: boolean;
    message: string;
    closedPosition?: Position;
    journalEntry?: TradeJournalEntry;
  } {
    const store = tradingStore;
    const posIndex = store.positions.findIndex((p) => p.positionId === positionId);

    if (posIndex === -1) {
      return { success: false, message: 'Position not found' };
    }

    const pos = store.positions[posIndex];
    const qtyToClose = options?.quantityToClose ? Math.min(options.quantityToClose, pos.quantity) : pos.quantity;
    const exitPrice = pos.currentPrice;
    const exitReason = options?.reason || 'Manual user position exit';

    const grossPnL = pos.side === 'LONG' ? (exitPrice - pos.averageEntryPrice) * qtyToClose : (pos.averageEntryPrice - exitPrice) * qtyToClose;
    const turnover = exitPrice * qtyToClose;
    const charges = PaperTradingEngine.calculateCharges(turnover, pos.productType === 'INTRADAY');
    const netPnL = Number((grossPnL - charges).toFixed(2));

    const durationMinutes = Math.max(1, Math.round((Date.now() - new Date(pos.entryTime).getTime()) / 60000));
    const riskPerShare = pos.stopLoss ? Math.abs(pos.averageEntryPrice - pos.stopLoss) : 1;
    const rMultiple = riskPerShare > 0 ? Number(((exitPrice - pos.averageEntryPrice) / riskPerShare).toFixed(2)) : 0;

    // Create Trade Journal Entry
    const journalEntry: TradeJournalEntry = {
      tradeId: `${pos.tradeId}_exit_${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      symbol: pos.symbol,
      exchange: pos.exchange,
      strategy: pos.strategyName,
      direction: pos.side,
      entryPrice: pos.averageEntryPrice,
      exitPrice,
      stopLoss: pos.stopLoss || 0,
      target: pos.target || 0,
      quantity: qtyToClose,
      grossPnL: Number(grossPnL.toFixed(2)),
      charges,
      netPnL,
      rMultiple,
      durationMinutes,
      entryTime: pos.entryTime,
      exitTime: new Date().toISOString(),
      status: netPnL > 0 ? 'WIN' : netPnL < 0 ? 'LOSS' : 'BREAKEVEN',
      reasonForEntry: `Executed by ${pos.strategyName}`,
      reasonForExit: exitReason,
      tradingMode: pos.tradingMode,
      tags: ['MANUAL_EXIT', pos.strategyName],
    };

    store.tradeJournal.unshift(journalEntry);

    // Update Daily Stats & Balance
    store.dailyStats.todayPnL += netPnL;
    store.dailyStats.tradesCount += 1;
    if (netPnL > 0) store.dailyStats.winningTrades += 1;
    else if (netPnL < 0) store.dailyStats.losingTrades += 1;

    if (pos.tradingMode === 'PAPER') {
      store.paperFunds.availableBalance += pos.averageEntryPrice * qtyToClose + netPnL;
      store.paperFunds.utilizedMargin = Math.max(0, store.paperFunds.utilizedMargin - pos.averageEntryPrice * qtyToClose);
    }

    // Record an exit order in the order book
    const exitOrder: Order = {
      orderId: `ord_exit_${Date.now()}_${pos.symbol.toLowerCase()}`,
      clientOrderId: `cl_exit_${Date.now()}`,
      symbol: pos.symbol,
      exchange: pos.exchange,
      side: pos.side === 'LONG' ? 'SELL' : 'BUY',
      orderType: 'MARKET',
      productType: pos.productType,
      quantity: qtyToClose,
      filledQuantity: qtyToClose,
      price: exitPrice,
      averageFillPrice: exitPrice,
      status: 'FILLED',
      tradingMode: pos.tradingMode,
      strategyName: pos.strategyName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      statusMessage: `Closed ${qtyToClose} units at ₹${exitPrice}. P&L: ₹${netPnL}`,
      charges,
      executionHistory: [
        { fromStatus: 'NONE', toStatus: 'ORDER_SENT', timestamp: new Date().toISOString() },
        { fromStatus: 'ORDER_SENT', toStatus: 'FILLED', timestamp: new Date().toISOString(), message: exitReason },
      ],
    };
    store.orders.unshift(exitOrder);

    if (qtyToClose >= pos.quantity) {
      store.positions.splice(posIndex, 1);
    } else {
      pos.quantity -= qtyToClose;
      pos.lastUpdated = new Date().toISOString();
    }

    logger.info('POSITION', `Position ${pos.symbol} closed (${qtyToClose} units). Realized Net P&L: ₹${netPnL}`, {
      symbol: pos.symbol,
      netPnL,
      exitPrice,
      reason: exitReason,
    });

    return {
      success: true,
      message: `Closed ${qtyToClose} units of ${pos.symbol} at ₹${exitPrice} (Net P&L: ₹${netPnL.toLocaleString()})`,
      closedPosition: pos,
      journalEntry,
    };
  }

  /**
   * Update Stop Loss and Target price for an open position
   */
  public static updateRiskLevels(positionId: string, stopLoss?: number, target?: number): { success: boolean; message: string } {
    const pos = tradingStore.positions.find((p) => p.positionId === positionId);
    if (!pos) {
      return { success: false, message: 'Position not found' };
    }

    if (stopLoss !== undefined) pos.stopLoss = stopLoss;
    if (target !== undefined) pos.target = target;
    pos.lastUpdated = new Date().toISOString();

    logger.info('POSITION', `Updated risk levels for ${pos.symbol}: SL=₹${pos.stopLoss}, Target=₹${pos.target}`);

    return {
      success: true,
      message: `Risk parameters updated for ${pos.symbol}`,
    };
  }
}
