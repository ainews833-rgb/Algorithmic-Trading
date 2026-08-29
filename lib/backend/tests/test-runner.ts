import { Signal, RiskConfig, Order } from '@/lib/types/trading';
import { PositionSizer } from '@/lib/backend/risk/position-sizer';
import { RiskManager } from '@/lib/backend/risk/risk-manager';
import { PaperTradingEngine } from '@/lib/backend/broker/paper-engine';
import { KillSwitchEngine } from '@/lib/backend/risk/kill-switch';
import { OrderManager } from '@/lib/backend/orders/order-manager';
import { DhanService } from '@/lib/backend/broker/dhan-service';
import { securityEngine } from '@/lib/backend/utils/security';
import { TradingViewWebhookHandler } from '@/lib/backend/webhooks/tradingview-handler';
import { tradingStore } from '@/lib/backend/database/store';

export interface TestCaseResult {
  id: number;
  name: string;
  category: string;
  passed: boolean;
  durationMs: number;
  assertion: string;
  details?: string;
  error?: string;
}

export interface TestSuiteReport {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  durationMs: number;
  timestamp: string;
  results: TestCaseResult[];
}

export class TestSuiteRunner {
  public static async runAll(): Promise<TestSuiteReport> {
    const suiteStart = Date.now();
    const results: TestCaseResult[] = [];

    // Helper to run a test with timer
    const runTest = async (
      id: number,
      name: string,
      category: string,
      assertion: string,
      fn: () => Promise<void> | void
    ) => {
      const t0 = Date.now();
      try {
        await fn();
        results.push({
          id,
          name,
          category,
          passed: true,
          durationMs: Date.now() - t0,
          assertion,
          details: 'Assertion passed successfully.',
        });
      } catch (err: any) {
        results.push({
          id,
          name,
          category,
          passed: false,
          durationMs: Date.now() - t0,
          assertion,
          error: err.message || String(err),
        });
      }
    };

    // Test 1: Signal Validation
    await runTest(1, 'TradingView Webhook Signal Schema Validation', 'WEBHOOK', 'Rejects missing symbol and invalid action enum', async () => {
      const invalidPayload = JSON.stringify({ symbol: '', action: 'INVALID_ACTION', entry: -50 });
      const res = await TradingViewWebhookHandler.handleWebhook(invalidPayload, {});
      if (res.isValid) throw new Error('Expected invalid payload to be rejected');
      if (res.statusCode !== 422 && res.statusCode !== 400) throw new Error(`Unexpected status code ${res.statusCode}`);
    });

    // Test 2: Risk Calculations & Limits
    await runTest(2, 'Pre-Trade Risk Capital Barrier Check', 'RISK', 'Blocks orders requesting capital above maxCapitalPerTrade', () => {
      const highCapitalSignal: Signal = {
        signalId: `sig_test_high_${Date.now()}`,
        symbol: 'TEST_HEAVY',
        exchange: 'NSE',
        action: 'BUY',
        entry: 5000,
        quantity: 500, // 500 * 5000 = ₹2,500,000 > max ₹100,000
        strategy: 'TradingView Webhook Bridge',
        timeframe: '15m',
        timestamp: new Date().toISOString(),
        requestId: `req_test_${Date.now()}`,
        status: 'PENDING',
      };
      const res = RiskManager.validateTrade(highCapitalSignal);
      // It should cap or fail if sizing exceeds capital
      if (res.passed && res.calculatedQuantity * highCapitalSignal.entry > tradingStore.riskConfig.maxCapitalPerTrade) {
        throw new Error('Risk manager allowed trade exceeding maxCapitalPerTrade');
      }
    });

    // Test 3: Quantity Calculation (Position Sizing)
    await runTest(3, 'Risk-Percentage Quantity Calculation Formula', 'POSITION_SIZING', 'Computes Quantity = floor(Risk Amount / Risk Per Share)', () => {
      const mockConfig: RiskConfig = {
        ...tradingStore.riskConfig,
        totalTradingCapital: 100000,
        maxRiskPerTradePercent: 1.0, // Risk = ₹1,000
        maxRiskPerTradeAmount: 2000,
        maxPositionSizeUnits: 1000,
        maxCapitalPerTrade: 100000,
        positionSizingMethod: 'PERCENT_RISK',
      };

      // Entry 100, SL 95 -> Risk Per Share = 5. Qty = floor(1000 / 5) = 200
      const result = PositionSizer.calculate({
        entryPrice: 100,
        stopLoss: 95,
        target: 110,
        availableCapital: 100000,
        riskConfig: mockConfig,
      });

      if (result.quantity !== 200) {
        throw new Error(`Expected quantity 200, but got ${result.quantity}`);
      }
      if (result.riskRewardRatio !== 2.0) {
        throw new Error(`Expected Risk:Reward 2.0, but got ${result.riskRewardRatio}`);
      }
    });

    // Test 4: Duplicate Signal Protection
    await runTest(4, 'Duplicate Signal Replay Protection', 'SECURITY', 'Rejects identical signal processed twice', () => {
      const nonceKey = `nonce_test_${Date.now()}`;
      const firstCheck = securityEngine.checkAndRegisterNonce(nonceKey);
      if (firstCheck.isDuplicate) throw new Error('First check should not be marked as duplicate');

      const secondCheck = securityEngine.checkAndRegisterNonce(nonceKey);
      if (!secondCheck.isDuplicate) throw new Error('Second check MUST be flagged as duplicate');
    });

    // Test 5: Paper Order Execution Simulation
    await runTest(5, 'Paper Execution Engine Fills & Margin Calculation', 'EXECUTION', 'Simulates realistic execution fill with slippage and charges', () => {
      const testOrder: Order = {
        orderId: `ord_test_${Date.now()}`,
        clientOrderId: `cl_test_${Date.now()}`,
        symbol: 'TEST_STOCK',
        exchange: 'NSE',
        side: 'BUY',
        orderType: 'MARKET',
        productType: 'INTRADAY',
        quantity: 10,
        filledQuantity: 0,
        price: 500,
        status: 'ORDER_SENT',
        tradingMode: 'PAPER',
        strategyName: 'Unit Test Suite',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        executionHistory: [],
      };

      const filled = PaperTradingEngine.executeOrder(testOrder, 500);
      if (filled.status !== 'FILLED') throw new Error('Order status should be FILLED');
      if (filled.filledQuantity !== 10) throw new Error('Filled quantity should equal ordered quantity');
      if (!filled.charges || filled.charges <= 0) throw new Error('Transaction charges must be calculated');
    });

    // Test 6: Stop-Loss Handling
    await runTest(6, 'Automatic Stop-Loss Trigger and Exit Execution', 'RISK', 'Detects market price breaching SL and creates exit order', () => {
      // Simulate position with SL
      const testPosId = `pos_sl_test_${Date.now()}`;
      tradingStore.positions.push({
        positionId: testPosId,
        symbol: 'SL_TEST_SYM',
        exchange: 'NSE',
        side: 'LONG',
        quantity: 10,
        averageEntryPrice: 100,
        currentPrice: 90, // Below SL
        stopLoss: 95,
        target: 120,
        unrealizedPnL: -100,
        unrealizedPnLPercent: -10,
        realizedPnL: 0,
        entryTime: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        tradingMode: 'PAPER',
        strategyName: 'SL Test',
        tradeId: `tr_sl_${Date.now()}`,
        productType: 'INTRADAY',
      });

      const { triggeredTrades } = PaperTradingEngine.checkStopLossAndTargetTriggers();
      const didTrigger = triggeredTrades.some((t) => t.includes('SL_TEST_SYM'));
      if (!didTrigger) throw new Error('Stop loss auto-trigger failed to fire for position below SL level');
    });

    // Test 7: Target Handling
    await runTest(7, 'Automatic Target Profit Trigger and Exit Execution', 'RISK', 'Detects price reaching Target level and secures profit', () => {
      const testPosId = `pos_tp_test_${Date.now()}`;
      tradingStore.positions.push({
        positionId: testPosId,
        symbol: 'TP_TEST_SYM',
        exchange: 'NSE',
        side: 'LONG',
        quantity: 10,
        averageEntryPrice: 100,
        currentPrice: 125, // Above TP
        stopLoss: 95,
        target: 120,
        unrealizedPnL: 250,
        unrealizedPnLPercent: 25,
        realizedPnL: 0,
        entryTime: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        tradingMode: 'PAPER',
        strategyName: 'TP Test',
        tradeId: `tr_tp_${Date.now()}`,
        productType: 'INTRADAY',
      });

      const { triggeredTrades } = PaperTradingEngine.checkStopLossAndTargetTriggers();
      const didTrigger = triggeredTrades.some((t) => t.includes('TP_TEST_SYM'));
      if (!didTrigger) throw new Error('Target profit auto-trigger failed to fire for position above TP level');
    });

    // Test 8: Daily Loss Limit Protection
    await runTest(8, 'Daily Loss Limit Enforcement Barrier', 'RISK', 'Locks new orders when realized daily loss exceeds maxDailyLoss', () => {
      const originalPnL = tradingStore.dailyStats.todayPnL;
      // Set artificial daily loss
      tradingStore.dailyStats.todayPnL = -20000; // Limit is ₹15,000

      const signal: Signal = {
        signalId: `sig_dl_${Date.now()}`,
        symbol: 'RELIANCE',
        exchange: 'NSE',
        action: 'BUY',
        entry: 1450,
        quantity: 10,
        strategy: 'TradingView Webhook Bridge',
        timeframe: '15m',
        timestamp: new Date().toISOString(),
        requestId: `req_${Date.now()}`,
        status: 'PENDING',
      };

      const result = RiskManager.validateTrade(signal);
      // Restore PnL
      tradingStore.dailyStats.todayPnL = originalPnL;
      tradingStore.dailyStats.isDailyLossLimitBreached = false;

      if (result.passed) {
        throw new Error('Risk manager should have rejected trade due to daily loss breach');
      }
      if (result.rejectionCode !== 'DAILY_LOSS_EXCEEDED') {
        throw new Error(`Expected rejectionCode DAILY_LOSS_EXCEEDED, got ${result.rejectionCode}`);
      }
    });

    // Test 9: Maximum Trades per Day Protection
    await runTest(9, 'Max Trades Per Day Limit Protection', 'RISK', 'Rejects trade when daily trade count reaches limit', () => {
      const originalTrades = tradingStore.dailyStats.tradesCount;
      tradingStore.dailyStats.tradesCount = 100; // Limit is 12

      const signal: Signal = {
        signalId: `sig_mt_${Date.now()}`,
        symbol: 'TCS',
        exchange: 'NSE',
        action: 'BUY',
        entry: 4100,
        quantity: 5,
        strategy: 'TradingView Webhook Bridge',
        timeframe: '15m',
        timestamp: new Date().toISOString(),
        requestId: `req_${Date.now()}`,
        status: 'PENDING',
      };

      const result = RiskManager.validateTrade(signal);
      tradingStore.dailyStats.tradesCount = originalTrades;
      tradingStore.dailyStats.isMaxTradesLimitReached = false;

      if (result.passed) {
        throw new Error('Risk manager should have rejected trade due to max daily trades reached');
      }
    });

    // Test 10: Emergency Kill Switch
    await runTest(10, 'Emergency Kill Switch Activation and Reset Flow', 'EMERGENCY', 'Instantly blocks trading and verifies secure reset requirement', () => {
      // Trigger
      KillSwitchEngine.trigger({ reason: 'Automated test suite trigger', closePositions: false, cancelPendingOrders: true });
      if (!tradingStore.systemSettings.isKillSwitchActive) {
        throw new Error('Kill switch should be active');
      }

      // Rejection while active
      const testSig: Signal = {
        signalId: `sig_ks_${Date.now()}`,
        symbol: 'SBIN',
        exchange: 'NSE',
        action: 'BUY',
        entry: 800,
        strategy: 'Test',
        timeframe: '5m',
        timestamp: new Date().toISOString(),
        requestId: `req_${Date.now()}`,
        status: 'PENDING',
      };
      const check = RiskManager.validateTrade(testSig);
      if (check.passed) throw new Error('Trade must be rejected while kill switch is active');

      // Invalid reset attempt
      const badReset = KillSwitchEngine.reset('WRONG_PHRASE');
      if (badReset.success) throw new Error('Kill switch should reject invalid reset phrase');

      // Valid reset
      const goodReset = KillSwitchEngine.reset('CONFIRM_RESET_KILL_SWITCH');
      if (!goodReset.success || tradingStore.systemSettings.isKillSwitchActive) {
        throw new Error('Kill switch should be disarmed with correct confirmation phrase');
      }
    });

    // Test 11: DhanHQ API Error Handling & Isolated Adapter
    await runTest(11, 'DhanHQ API Graceful Isolation & Health Check', 'BROKER', 'Handles offline credentials safely without crashing', async () => {
      const health = await DhanService.testConnection();
      // When credentials are not provided or mock, it should report connected: false or mock mode safely
      if (health.latencyMs < 0) throw new Error('Latency must be non-negative');
      if (typeof health.message !== 'string') throw new Error('Health check message should be string');
    });

    // Test 12: Order Idempotency Verification
    await runTest(12, 'Order Idempotency State Machine Guard', 'OMS', 'Guarantees the same signal cannot trigger dual orders', async () => {
      const fixedSignalId = `sig_idempotency_${Date.now()}`;
      const signal: Signal = {
        signalId: fixedSignalId,
        symbol: 'TATAMOTORS',
        exchange: 'NSE',
        action: 'BUY',
        entry: 715,
        quantity: 5,
        strategy: 'TradingView Webhook Bridge',
        timeframe: '15m',
        timestamp: new Date().toISOString(),
        requestId: `req_idem_${Date.now()}`,
        status: 'PENDING',
      };

      const firstProcess = await OrderManager.processSignal(signal);
      const secondProcess = await OrderManager.processSignal(signal);

      if (secondProcess.success) {
        throw new Error('Second execution with same signalId should be rejected by idempotency guard');
      }
    });

    const passedTests = results.filter((r) => r.passed).length;
    const failedTests = results.filter((r) => !r.passed).length;

    return {
      totalTests: results.length,
      passedTests,
      failedTests,
      durationMs: Date.now() - suiteStart,
      timestamp: new Date().toISOString(),
      results,
    };
  }
}
