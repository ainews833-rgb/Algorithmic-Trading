import { NextResponse } from 'next/server';
import { tradingStore } from '@/lib/backend/database/store';
import { PaperTradingEngine } from '@/lib/backend/broker/paper-engine';
import { DhanService } from '@/lib/backend/broker/dhan-service';
import { AnalyticsService } from '@/lib/backend/analytics/analytics-service';

export async function GET() {
  try {
    // 1. Auto-check SL / TP triggers on open positions
    PaperTradingEngine.checkStopLossAndTargetTriggers();

    const store = tradingStore;

    // 2. Calculate current portfolio values
    const openPositions = store.positions.filter((p) => p.quantity > 0);
    const totalUnrealizedPnL = openPositions.reduce((acc, p) => acc + p.unrealizedPnL, 0);
    const currentRiskExposure = openPositions.reduce((acc, p) => acc + p.quantity * p.currentPrice, 0);

    // 3. Trade stats
    const todayTrades = store.tradeJournal.filter((t) => t.date === store.dailyStats.date);
    const winningToday = todayTrades.filter((t) => t.netPnL > 0).length;
    const todayWinRate = todayTrades.length > 0 ? Number(((winningToday / todayTrades.length) * 100).toFixed(1)) : 0;

    const overallAnalytics = AnalyticsService.getAnalyticsSummary();

    // 4. Broker funds check
    let funds = store.paperFunds;
    if (store.systemSettings.tradingMode === 'LIVE') {
      funds = await DhanService.getFunds();
    }

    return NextResponse.json({
      success: true,
      data: {
        algoStatus: store.systemSettings.isAlgoRunning ? 'ON' : 'OFF',
        isAlgoRunning: store.systemSettings.isAlgoRunning,
        tradingMode: store.systemSettings.tradingMode,
        isKillSwitchActive: store.systemSettings.isKillSwitchActive,
        killSwitchReason: store.systemSettings.killSwitchReason,
        funds,
        todayPnL: Number(store.dailyStats.todayPnL.toFixed(2)),
        todayUnrealizedPnL: Number(totalUnrealizedPnL.toFixed(2)),
        overallNetPnL: overallAnalytics.totalNetPnL,
        overallGrossPnL: overallAnalytics.totalGrossPnL,
        overallWinRate: overallAnalytics.winRate,
        overallProfitFactor: overallAnalytics.profitFactor,
        maxDrawdownPercent: overallAnalytics.maxDrawdownPercent,
        todayTradesCount: store.dailyStats.tradesCount,
        todayWinningTrades: store.dailyStats.winningTrades,
        todayLosingTrades: store.dailyStats.losingTrades,
        todayWinRate,
        currentRiskExposure: Number(currentRiskExposure.toFixed(2)),
        dailyLossUsed: Math.max(0, -store.dailyStats.todayPnL),
        maxDailyLoss: store.riskConfig.maxDailyLoss,
        isDailyLossLimitBreached: store.dailyStats.isDailyLossLimitBreached,
        openPositionsCount: openPositions.length,
        maxOpenPositions: store.riskConfig.maxOpenPositions,
        lastReceivedSignal: store.signals.length > 0 ? store.signals[0] : null,
        lastExecutedOrder: store.orders.length > 0 ? store.orders[0] : null,
        openPositions,
        recentOrders: store.orders.slice(0, 10),
        recentSignals: store.signals.slice(0, 10),
        systemHealth: {
          webhookListener: store.systemSettings.isAlgoRunning && !store.systemSettings.isKillSwitchActive ? 'HEALTHY' : 'PAUSED',
          dhanApiStatus: store.systemSettings.dhanClientId ? 'CONFIGURED' : 'MOCK_PAPER',
          riskEngine: 'ACTIVE',
          databaseState: 'PERSISTED',
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
