import { NextRequest, NextResponse } from 'next/server';
import { tradingStore } from '@/lib/backend/database/store';
import { OrderManager } from '@/lib/backend/orders/order-manager';
import { Signal } from '@/lib/types/trading';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = Number(searchParams.get('limit') || 50);
    const status = searchParams.get('status');

    let orders = [...tradingStore.orders];
    if (status) {
      orders = orders.filter((o) => o.status === status);
    }

    return NextResponse.json({
      success: true,
      data: orders.slice(0, limit),
      totalCount: orders.length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { symbol, exchange = 'NSE', side, price, stopLoss, target, quantity, strategy = 'Manual Terminal Order' } = body;

    if (!symbol || !side || !price) {
      return NextResponse.json({ success: false, error: 'Symbol, side, and price are required' }, { status: 400 });
    }

    const signal: Signal = {
      signalId: `sig_manual_${Date.now()}`,
      symbol: symbol.toUpperCase().trim(),
      exchange: exchange.toUpperCase().trim(),
      action: side.toUpperCase().trim() as Signal['action'],
      entry: Number(price),
      stopLoss: stopLoss ? Number(stopLoss) : undefined,
      target: target ? Number(target) : undefined,
      quantity: quantity ? Number(quantity) : undefined,
      strategy,
      timeframe: 'Manual',
      timestamp: new Date().toISOString(),
      requestId: `req_manual_${Date.now()}`,
      status: 'PENDING',
    };

    const result = await OrderManager.processSignal(signal);

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.rejectionReason, order: result.order }, { status: 422 });
    }

    return NextResponse.json({
      success: true,
      message: 'Order created and processed successfully',
      order: result.order,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get('orderId');

    if (!orderId) {
      return NextResponse.json({ success: false, error: 'orderId is required' }, { status: 400 });
    }

    const result = OrderManager.cancelOrder(orderId);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
