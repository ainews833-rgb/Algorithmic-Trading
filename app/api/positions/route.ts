import { NextRequest, NextResponse } from 'next/server';
import { tradingStore } from '@/lib/backend/database/store';
import { PositionManager } from '@/lib/backend/orders/position-manager';

export async function GET() {
  try {
    const positions = tradingStore.positions.filter((p) => p.quantity > 0);
    return NextResponse.json({
      success: true,
      data: positions,
      totalCount: positions.length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, positionId, quantityToClose, reason, stopLoss, target, symbol, newPrice } = body;

    // Action: Close position
    if (action === 'CLOSE') {
      if (!positionId) {
        return NextResponse.json({ success: false, error: 'positionId is required' }, { status: 400 });
      }
      const result = PositionManager.closePosition(positionId, { quantityToClose, reason });
      return NextResponse.json(result, { status: result.success ? 200 : 400 });
    }

    // Action: Update Risk Levels
    if (action === 'UPDATE_RISK') {
      if (!positionId) {
        return NextResponse.json({ success: false, error: 'positionId is required' }, { status: 400 });
      }
      const result = PositionManager.updateRiskLevels(positionId, stopLoss, target);
      return NextResponse.json(result, { status: result.success ? 200 : 400 });
    }

    // Action: Simulate Price Tick
    if (action === 'SIMULATE_TICK') {
      if (!symbol || !newPrice) {
        return NextResponse.json({ success: false, error: 'symbol and newPrice required' }, { status: 400 });
      }
      tradingStore.updateMarketTick(symbol.toUpperCase(), Number(newPrice));
      return NextResponse.json({
        success: true,
        message: `Market tick updated for ${symbol} to ₹${newPrice}`,
        positions: tradingStore.positions,
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action specified' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
