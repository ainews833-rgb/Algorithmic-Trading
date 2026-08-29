import { NextRequest, NextResponse } from 'next/server';
import { KillSwitchEngine } from '@/lib/backend/risk/kill-switch';
import { tradingStore } from '@/lib/backend/database/store';

export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      isKillSwitchActive: tradingStore.systemSettings.isKillSwitchActive,
      activatedAt: tradingStore.systemSettings.killSwitchActivatedAt,
      reason: tradingStore.systemSettings.killSwitchReason,
      isAlgoRunning: tradingStore.systemSettings.isAlgoRunning,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, reason, closePositions, cancelPendingOrders, confirmationKey } = body;

    // Action: TRIGGER
    if (action === 'TRIGGER') {
      const result = KillSwitchEngine.trigger({
        reason: reason || 'Manual Emergency Kill Switch Triggered from Trading Terminal',
        closePositions,
        cancelPendingOrders,
        initiatedBy: 'USER_INTERFACE',
      });
      return NextResponse.json(result);
    }

    // Action: RESET
    if (action === 'RESET') {
      const result = KillSwitchEngine.reset(confirmationKey);
      return NextResponse.json(result, { status: result.success ? 200 : 400 });
    }

    return NextResponse.json({ success: false, error: 'Invalid action. Use "TRIGGER" or "RESET"' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
