import { NextRequest, NextResponse } from 'next/server';
import { tradingStore } from '@/lib/backend/database/store';
import { OrderManager } from '@/lib/backend/orders/order-manager';
import { Signal } from '@/lib/types/trading';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = Number(searchParams.get('limit') || 50);
    const status = searchParams.get('status');

    let signals = [...tradingStore.signals];
    if (status) {
      signals = signals.filter((s) => s.status === status);
    }

    return NextResponse.json({
      success: true,
      data: signals.slice(0, limit),
      totalCount: signals.length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { symbol, exchange = 'NSE', action, entry, stopLoss, target, quantity, strategy = 'Manual Signal Tester', timeframe = '15m' } = body;

    if (!symbol || !action || !entry) {
      return NextResponse.json({ success: false, error: 'Symbol, action, and entry price are required' }, { status: 400 });
    }

    const signal: Signal = {
      signalId: `sig_test_${Date.now()}`,
      symbol: symbol.toUpperCase().trim(),
      exchange: exchange.toUpperCase().trim(),
      action: action.toUpperCase().trim() as Signal['action'],
      entry: Number(entry),
      stopLoss: stopLoss ? Number(stopLoss) : undefined,
      target: target ? Number(target) : undefined,
      quantity: quantity ? Number(quantity) : undefined,
      strategy,
      timeframe,
      timestamp: new Date().toISOString(),
      requestId: `req_${Date.now()}`,
      status: 'PENDING',
    };

    const result = await OrderManager.processSignal(signal);

    return NextResponse.json({
      success: result.success,
      signal,
      order: result.order,
      rejectionReason: result.rejectionReason,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
