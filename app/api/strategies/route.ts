import { NextRequest, NextResponse } from 'next/server';
import { tradingStore } from '@/lib/backend/database/store';
import { BacktestEngine } from '@/lib/backend/strategies/backtest-engine';

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: tradingStore.strategies,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, strategyId, isEnabled, symbol, initialCapital, parameters } = body;

    // Action: Toggle strategy enable/disable
    if (action === 'TOGGLE_ENABLED') {
      const strat = tradingStore.strategies.find((s) => s.id === strategyId);
      if (!strat) {
        return NextResponse.json({ success: false, error: 'Strategy not found' }, { status: 404 });
      }
      strat.isEnabled = !!isEnabled;
      return NextResponse.json({
        success: true,
        message: `Strategy '${strat.name}' is now ${strat.isEnabled ? 'ENABLED' : 'DISABLED'}`,
        strategy: strat,
      });
    }

    // Action: Run Backtest
    if (action === 'BACKTEST') {
      if (!strategyId || !symbol) {
        return NextResponse.json({ success: false, error: 'strategyId and symbol are required for backtest' }, { status: 400 });
      }

      const backtestResult = BacktestEngine.runBacktest({
        strategyId,
        symbol: symbol.toUpperCase().trim(),
        initialCapital: initialCapital ? Number(initialCapital) : undefined,
        parameters,
      });

      return NextResponse.json({
        success: true,
        data: backtestResult,
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
