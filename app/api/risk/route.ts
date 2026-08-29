import { NextRequest, NextResponse } from 'next/server';
import { tradingStore } from '@/lib/backend/database/store';
import { logger } from '@/lib/backend/utils/logger';

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: {
        config: tradingStore.riskConfig,
        dailyStats: tradingStore.dailyStats,
        openPositionsCount: tradingStore.positions.filter((p) => p.quantity > 0).length,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const updates = await req.json();

    // Sanitize and update risk config
    const config = tradingStore.riskConfig;
    if (updates.totalTradingCapital !== undefined) config.totalTradingCapital = Number(updates.totalTradingCapital);
    if (updates.maxCapitalPerTrade !== undefined) config.maxCapitalPerTrade = Number(updates.maxCapitalPerTrade);
    if (updates.maxRiskPerTradePercent !== undefined) config.maxRiskPerTradePercent = Number(updates.maxRiskPerTradePercent);
    if (updates.maxRiskPerTradeAmount !== undefined) config.maxRiskPerTradeAmount = Number(updates.maxRiskPerTradeAmount);
    if (updates.maxDailyLoss !== undefined) config.maxDailyLoss = Number(updates.maxDailyLoss);
    if (updates.maxDailyTrades !== undefined) config.maxDailyTrades = Number(updates.maxDailyTrades);
    if (updates.maxOpenPositions !== undefined) config.maxOpenPositions = Number(updates.maxOpenPositions);
    if (updates.maxPositionSizeUnits !== undefined) config.maxPositionSizeUnits = Number(updates.maxPositionSizeUnits);
    if (updates.maxSimultaneousExposure !== undefined) config.maxSimultaneousExposure = Number(updates.maxSimultaneousExposure);
    if (updates.minRiskRewardRatio !== undefined) config.minRiskRewardRatio = Number(updates.minRiskRewardRatio);
    if (updates.tradingSessionStart !== undefined) config.tradingSessionStart = String(updates.tradingSessionStart);
    if (updates.tradingSessionEnd !== undefined) config.tradingSessionEnd = String(updates.tradingSessionEnd);
    if (updates.maxConsecutiveLosses !== undefined) config.maxConsecutiveLosses = Number(updates.maxConsecutiveLosses);
    if (updates.positionSizingMethod !== undefined) config.positionSizingMethod = updates.positionSizingMethod;
    if (updates.fixedQuantity !== undefined) config.fixedQuantity = Number(updates.fixedQuantity);
    if (updates.fixedCapitalAmount !== undefined) config.fixedCapitalAmount = Number(updates.fixedCapitalAmount);
    if (updates.percentCapital !== undefined) config.percentCapital = Number(updates.percentCapital);
    if (updates.enforceSessionHours !== undefined) config.enforceSessionHours = Boolean(updates.enforceSessionHours);

    logger.info('RISK', 'Risk management configuration updated by user', config);

    return NextResponse.json({
      success: true,
      message: 'Risk parameters updated successfully',
      config,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
