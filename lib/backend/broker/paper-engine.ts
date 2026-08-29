import {
  Order,
  Position,
  Signal,
  TradeJournalEntry,
  OrderSide,
  OrderStatus,
} from '@/lib/types/trading';
import { tradingStore } from '@/lib/backend/database/store';
import { logger } from '@/lib/backend/utils/logger';

/**
 * High-Fidelity Paper Trading Simulation Engine
 * Models realistic fills, slippage, broker taxes/charges, stop-loss and target triggers.
 */
export class PaperTradingEngine {
  /**
   * Calculates realistic Indian equity & F&O transaction charges
   * (Brokerage, STT, Exchange Turnover Fee, SEBI Charges, Stamp Duty, GST)
   */
  public static calculateCharges(turnover: number, isIntraday: boolean = true): number {
    const brokerage = Math.min(20, turnover * 0.0003);
    const stt = isIntraday ? turnover * 0.00025 : turnover * 0.001; // STT on sell side for intraday
    const exchangeTurnover = turnover * 0.0000345;
    const sebiCharges = turnover * 0.000001;
    const stampDuty = turnover * 0.00003;
    const gst = (brokerage + exchangeTurnover + sebiCharges) * 0.18;
    const totalCharges = brokerage + stt + exchangeTurnover + sebiCharges + stampDuty + gst;
    return Number(totalCharges.toFixed(2));
  }

  /**
   * Executes a paper order with realistic simulation
   */
  public static executeOrder(order: Order, currentMarketPrice?: number): Order {
    const store = tradingStore;
    const executionPrice = currentMarketPrice || order.price;

    // Apply micro-slippage for market orders (0.02% random variation)
    const slippageFactor = order.orderType === 'MARKET' ? (Math.random() * 0.0004 - 0.0002) : 0;
    const fillPrice = Number((executionPrice * (1 + (order.side === 'BUY' ? slippageFactor : -slippageFactor))).toFixed(2));

    const turnover = fillPrice * order.quantity;
    const charges = this.calculateCharges(turnover, order.productType === 'INTRADAY');

    order.filledQuantity = order.quantity;
    order.averageFillPrice = fillPrice;
    order.status = 'FILLED';
    order.charges = charges;
    order.updatedAt = new Date().toISOString();
    order.statusMessage = `Paper order executed at ₹${fillPrice} (charges: ₹${charges})`;

    order.executionHistory.push({
      fromStatus: 'ORDER_SENT',
      toStatus: 'FILLED',
      timestamp: new Date().toISOString(),
      message: `Paper fill at ₹${fillPrice} via Simulated Execution Router`,
    });

    // Update or Create Position
    if (order.side === 'BUY') {
      const existingPos = store.positions.find((p) => p.symbol === order.symbol && p.side === 'LONG');
      if (existingPos) {
        // Average up/down
        const totalCost = existingPos.averageEntryPrice * existingPos.quantity + fillPrice * order.quantity;
        const totalQty = existingPos.quantity + order.quantity;
        existingPos.averageEntryPrice = Number((totalCost / totalQty).toFixed(2));
        existingPos.quantity = totalQty;
        existingPos.currentPrice = fillPrice;
        existingPos.lastUpdated = new Date().toISOString();
      } else {
        const newPos: Position = {
          positionId: `pos_${order.symbol.toLowerCase()}_${Date.now()}`,
          symbol: order.symbol,
          exchange: order.exchange,
          side: 'LONG',
          quantity: order.quantity,
          averageEntryPrice: fillPrice,
          currentPrice: fillPrice,
          stopLoss: order.stopLoss,
          target: order.target,
          unrealizedPnL: 0,
          unrealizedPnLPercent: 0,
          realizedPnL: 0,
          entryTime: new Date().toISOString(),
          lastUpdated: new Date().toISOString(),
          tradingMode: 'PAPER',
          strategyName: order.strategyName,
          tradeId: `tr_${Date.now()}_${order.symbol}`,
          productType: order.productType,
        };
        store.positions.push(newPos);
      }

      // Deduct margin from virtual paper funds
      store.paperFunds.utilizedMargin += turnover;
      store.paperFunds.availableBalance = Math.max(0, store.paperFunds.availableBalance - turnover - charges);
    } else {
      // SELL / EXIT Order
      const existingPosIndex = store.positions.findIndex((p) => p.symbol === order.symbol);
      if (existingPosIndex >= 0) {
        const pos = store.positions[existingPosIndex];
        const exitQty = Math.min(order.quantity, pos.quantity);
        const grossPnL = (fillPrice - pos.averageEntryPrice) * exitQty;
        const netPnL = grossPnL - charges;

        // Record in Trade Journal
        const entryTimeMs = new Date(pos.entryTime).getTime();
        const durationMinutes = Math.max(1, Math.round((Date.now() - entryTimeMs) / 60000));
        const riskPerShare = pos.stopLoss ? Math.abs(pos.averageEntryPrice - pos.stopLoss) : 1;
        const rMultiple = riskPerShare > 0 ? Number(((fillPrice - pos.averageEntryPrice) / riskPerShare).toFixed(2)) : 0;

        const journalEntry: TradeJournalEntry = {
          tradeId: pos.tradeId,
          date: new Date().toISOString().split('T')[0],
          symbol: pos.symbol,
          exchange: pos.exchange,
          strategy: pos.strategyName,
          direction: pos.side,
          entryPrice: pos.averageEntryPrice,
          exitPrice: fillPrice,
          stopLoss: pos.stopLoss || 0,
          target: pos.target || 0,
          quantity: exitQty,
          grossPnL: Number(grossPnL.toFixed(2)),
          charges,
          netPnL: Number(netPnL.toFixed(2)),
          rMultiple,
          durationMinutes,
          entryTime: pos.entryTime,
          exitTime: new Date().toISOString(),
          status: netPnL > 0 ? 'WIN' : netPnL < 0 ? 'LOSS' : 'BREAKEVEN',
          reasonForEntry: `Strategy signal: ${order.strategyName}`,
          reasonForExit: order.statusMessage || 'Manual / Webhook Exit',
          tradingMode: 'PAPER',
          tags: ['PAPER', order.strategyName],
        };

        store.tradeJournal.unshift(journalEntry);

        // Update Daily Stats & Paper Funds
        store.dailyStats.todayPnL += netPnL;
        store.dailyStats.tradesCount += 1;
        if (netPnL > 0) {
          store.dailyStats.winningTrades += 1;
          store.dailyStats.consecutiveLosses = 0;
        } else if (netPnL < 0) {
          store.dailyStats.losingTrades += 1;
          store.dailyStats.consecutiveLosses += 1;
        }

        store.paperFunds.availableBalance += pos.averageEntryPrice * exitQty + netPnL;
        store.paperFunds.utilizedMargin = Math.max(0, store.paperFunds.utilizedMargin - pos.averageEntryPrice * exitQty);

        if (exitQty >= pos.quantity) {
          store.positions.splice(existingPosIndex, 1);
        } else {
          pos.quantity -= exitQty;
          pos.lastUpdated = new Date().toISOString();
        }
      }
    }

    logger.success('ORDER', `Paper order ${order.orderId} filled: ${order.side} ${order.quantity} ${order.symbol} @ ₹${fillPrice}`, {
      orderId: order.orderId,
      symbol: order.symbol,
      fillPrice,
      charges,
    });

    return order;
  }

  /**
   * Monitor SL / TP triggers across all active open positions
   */
  public static checkStopLossAndTargetTriggers(): { triggeredTrades: string[] } {
    const store = tradingStore;
    const triggeredTrades: string[] = [];
    const positionsCopy = [...store.positions];

    for (const pos of positionsCopy) {
      if (pos.quantity <= 0) continue;

      let shouldExit = false;
      let exitReason = '';

      if (pos.side === 'LONG') {
        if (pos.stopLoss && pos.currentPrice <= pos.stopLoss) {
          shouldExit = true;
          exitReason = `AUTOMATIC_STOP_LOSS_HIT: Current price ₹${pos.currentPrice} breached SL level ₹${pos.stopLoss}`;
        } else if (pos.target && pos.currentPrice >= pos.target) {
          shouldExit = true;
          exitReason = `AUTOMATIC_TARGET_PROFIT_HIT: Current price ₹${pos.currentPrice} reached Target level ₹${pos.target}`;
        }
      } else {
        // Short Position
        if (pos.stopLoss && pos.currentPrice >= pos.stopLoss) {
          shouldExit = true;
          exitReason = `AUTOMATIC_STOP_LOSS_HIT: Current price ₹${pos.currentPrice} breached SL level ₹${pos.stopLoss}`;
        } else if (pos.target && pos.currentPrice <= pos.target) {
          shouldExit = true;
          exitReason = `AUTOMATIC_TARGET_PROFIT_HIT: Current price ₹${pos.currentPrice} reached Target level ₹${pos.target}`;
        }
      }

      if (shouldExit) {
        logger.info('POSITION', `Auto exit triggered for ${pos.symbol}: ${exitReason}`);
        const exitOrder: Order = {
          orderId: `ord_auto_exit_${Date.now()}_${pos.symbol}`,
          clientOrderId: `cl_auto_${Date.now()}`,
          symbol: pos.symbol,
          exchange: pos.exchange,
          side: pos.side === 'LONG' ? 'SELL' : 'BUY',
          orderType: 'MARKET',
          productType: pos.productType,
          quantity: pos.quantity,
          filledQuantity: 0,
          price: pos.currentPrice,
          status: 'ORDER_SENT',
          tradingMode: pos.tradingMode,
          strategyName: pos.strategyName,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          statusMessage: exitReason,
          executionHistory: [
            { fromStatus: 'NONE', toStatus: 'ORDER_SENT', timestamp: new Date().toISOString(), message: exitReason },
          ],
        };

        store.orders.unshift(exitOrder);
        this.executeOrder(exitOrder, pos.currentPrice);
        triggeredTrades.push(`${pos.symbol} (${exitReason})`);
      }
    }

    return { triggeredTrades };
  }
}
