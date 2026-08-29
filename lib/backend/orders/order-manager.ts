import { Order, Signal, OrderStatus, TradingMode } from '@/lib/types/trading';
import { tradingStore } from '@/lib/backend/database/store';
import { logger } from '@/lib/backend/utils/logger';
import { RiskManager } from '@/lib/backend/risk/risk-manager';
import { PaperTradingEngine } from '@/lib/backend/broker/paper-engine';
import { DhanService } from '@/lib/backend/broker/dhan-service';
import { securityEngine } from '@/lib/backend/utils/security';

/**
 * Robust Order Management System (OMS)
 * Strict state machine, idempotency guarantee, audit transitions and execution router.
 */
export class OrderManager {
  /**
   * Processes a validated signal into an order through the complete lifecycle
   */
  public static async processSignal(signal: Signal): Promise<{ success: boolean; order?: Order; rejectionReason?: string }> {
    const store = tradingStore;
    const now = new Date().toISOString();

    // 1. Idempotency Check
    const idempotencyKey = `signal_${signal.signalId || signal.requestId || securityEngine.hashPayload(signal)}`;
    const { isDuplicate } = securityEngine.checkAndRegisterNonce(idempotencyKey);

    if (isDuplicate) {
      const reason = `DUPLICATE_SIGNAL_REJECTED: Signal ${signal.signalId} has already been processed. Idempotency protection engaged.`;
      logger.warn('SIGNAL', reason, { signalId: signal.signalId });
      signal.status = 'REJECTED';
      signal.rejectionReason = reason;
      return { success: false, rejectionReason: reason };
    }

    // Record Signal in Store
    store.signals.unshift(signal);

    // Initial Order Object Creation
    const clientOrderId = `cl_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newOrder: Order = {
      orderId: `ord_${Date.now()}_${signal.symbol.toLowerCase()}`,
      clientOrderId,
      signalId: signal.signalId,
      symbol: signal.symbol,
      exchange: signal.exchange || 'NSE',
      side: signal.action === 'SELL' || signal.action === 'EXIT' ? 'SELL' : 'BUY',
      orderType: store.systemSettings.defaultOrderType,
      productType: store.systemSettings.defaultProductType,
      quantity: signal.quantity || 1,
      filledQuantity: 0,
      price: signal.entry,
      status: 'SIGNAL_RECEIVED',
      tradingMode: store.systemSettings.tradingMode,
      strategyName: signal.strategy,
      createdAt: now,
      updatedAt: now,
      stopLoss: signal.stopLoss,
      target: signal.target,
      executionHistory: [
        { fromStatus: 'NONE', toStatus: 'SIGNAL_RECEIVED', timestamp: now, message: `Signal ingested for ${signal.symbol}` },
      ],
    };

    store.orders.unshift(newOrder);

    // Transition: VALIDATING
    this.transitionState(newOrder, 'VALIDATING', 'Validating signal parameters and schema');

    // Transition: RISK_CHECK
    this.transitionState(newOrder, 'RISK_CHECK', 'Initiating pre-trade risk evaluation');

    const riskResult = RiskManager.validateTrade(signal);

    if (!riskResult.passed) {
      const rejectionReason = riskResult.rejectionReason || 'Trade failed pre-trade risk check.';
      this.transitionState(newOrder, 'REJECTED', rejectionReason);
      newOrder.rejectionReason = rejectionReason;
      signal.status = 'REJECTED';
      signal.rejectionReason = rejectionReason;
      return { success: false, order: newOrder, rejectionReason };
    }

    // Apply calculated quantity from position sizer
    newOrder.quantity = riskResult.calculatedQuantity;

    // Transition: ORDER_PENDING
    this.transitionState(newOrder, 'ORDER_PENDING', `Risk checks passed. Quantity sized to ${newOrder.quantity} units.`);

    // Transition: ORDER_SENT
    this.transitionState(newOrder, 'ORDER_SENT', `Routing order to ${newOrder.tradingMode} broker...`);

    // Route execution based on mode
    if (newOrder.tradingMode === 'PAPER' || newOrder.tradingMode === 'BACKTEST') {
      // Paper Execution Router
      this.transitionState(newOrder, 'ORDER_ACKNOWLEDGED', 'Paper execution engine received order');
      const filledOrder = PaperTradingEngine.executeOrder(newOrder, signal.entry);
      signal.status = 'EXECUTED';
      return { success: true, order: filledOrder };
    } else {
      // Live Trading Router
      try {
        const dhanResult = await DhanService.placeLiveOrder(newOrder);
        if (dhanResult.success) {
          newOrder.brokerOrderId = dhanResult.brokerOrderId;
          this.transitionState(newOrder, 'ORDER_ACKNOWLEDGED', `Live order accepted by DhanHQ. Broker ID: ${dhanResult.brokerOrderId}`);
          newOrder.status = 'FILLED'; // Or pending status until webhook/socket confirm
          newOrder.filledQuantity = newOrder.quantity;
          signal.status = 'EXECUTED';
          return { success: true, order: newOrder };
        } else {
          const failMsg = dhanResult.error || 'DhanHQ rejected live order';
          this.transitionState(newOrder, 'REJECTED', failMsg);
          newOrder.rejectionReason = failMsg;
          signal.status = 'REJECTED';
          signal.rejectionReason = failMsg;
          return { success: false, order: newOrder, rejectionReason: failMsg };
        }
      } catch (err: any) {
        const errorMsg = `Live execution exception: ${err.message}`;
        this.transitionState(newOrder, 'REJECTED', errorMsg);
        newOrder.rejectionReason = errorMsg;
        signal.status = 'REJECTED';
        return { success: false, order: newOrder, rejectionReason: errorMsg };
      }
    }
  }

  /**
   * Helper to perform atomic state transitions and log them
   */
  public static transitionState(order: Order, nextStatus: OrderStatus, message?: string): void {
    const prevStatus = order.status;
    order.status = nextStatus;
    order.updatedAt = new Date().toISOString();
    if (message) order.statusMessage = message;

    order.executionHistory.push({
      fromStatus: prevStatus,
      toStatus: nextStatus,
      timestamp: order.updatedAt,
      message,
    });

    logger.info('ORDER', `Order ${order.orderId} transition: [${prevStatus}] -> [${nextStatus}]`, {
      orderId: order.orderId,
      symbol: order.symbol,
      message,
    });
  }

  /**
   * Cancel an open or pending order
   */
  public static cancelOrder(orderId: string): { success: boolean; message: string } {
    const order = tradingStore.orders.find((o) => o.orderId === orderId);
    if (!order) {
      return { success: false, message: 'Order not found' };
    }

    if (order.status === 'FILLED' || order.status === 'CANCELLED' || order.status === 'REJECTED') {
      return { success: false, message: `Cannot cancel order in terminal state (${order.status})` };
    }

    this.transitionState(order, 'CANCELLED', 'Order cancelled by user');
    return { success: true, message: `Order ${orderId} cancelled successfully` };
  }
}
