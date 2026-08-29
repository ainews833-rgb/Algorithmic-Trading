import { NextRequest, NextResponse } from 'next/server';
import { tradingStore } from '@/lib/backend/database/store';
import { logger } from '@/lib/backend/utils/logger';

export async function GET() {
  try {
    const s = tradingStore.systemSettings;
    // Hide raw secret token from returning in plain text to client if desired, or return masked
    return NextResponse.json({
      success: true,
      data: {
        tradingMode: s.tradingMode,
        isAlgoRunning: s.isAlgoRunning,
        isKillSwitchActive: s.isKillSwitchActive,
        killSwitchReason: s.killSwitchReason,
        killSwitchClosePositionsOnTrigger: s.killSwitchClosePositionsOnTrigger,
        killSwitchCancelPendingOrdersOnTrigger: s.killSwitchCancelPendingOrdersOnTrigger,
        defaultOrderType: s.defaultOrderType,
        defaultProductType: s.defaultProductType,
        webhookSecret: s.webhookSecret,
        enableWebhookAuth: s.enableWebhookAuth,
        maxWebhookAgeSeconds: s.maxWebhookAgeSeconds,
        dhanClientId: s.dhanClientId,
        hasDhanAccessToken: Boolean(s.dhanAccessToken && s.dhanAccessToken.length > 5),
        dhanBaseUrl: s.dhanBaseUrl,
        liveTradingConfirmed: s.liveTradingConfirmed,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const s = tradingStore.systemSettings;

    if (body.isAlgoRunning !== undefined) s.isAlgoRunning = Boolean(body.isAlgoRunning);
    if (body.defaultOrderType !== undefined) s.defaultOrderType = body.defaultOrderType;
    if (body.defaultProductType !== undefined) s.defaultProductType = body.defaultProductType;
    if (body.webhookSecret !== undefined) s.webhookSecret = String(body.webhookSecret);
    if (body.enableWebhookAuth !== undefined) s.enableWebhookAuth = Boolean(body.enableWebhookAuth);
    if (body.maxWebhookAgeSeconds !== undefined) s.maxWebhookAgeSeconds = Number(body.maxWebhookAgeSeconds);
    if (body.dhanClientId !== undefined) s.dhanClientId = String(body.dhanClientId).trim();
    if (body.dhanAccessToken !== undefined && body.dhanAccessToken !== '') {
      s.dhanAccessToken = String(body.dhanAccessToken).trim();
    }
    if (body.dhanBaseUrl !== undefined) s.dhanBaseUrl = String(body.dhanBaseUrl).trim();
    if (body.killSwitchClosePositionsOnTrigger !== undefined) {
      s.killSwitchClosePositionsOnTrigger = Boolean(body.killSwitchClosePositionsOnTrigger);
    }
    if (body.killSwitchCancelPendingOrdersOnTrigger !== undefined) {
      s.killSwitchCancelPendingOrdersOnTrigger = Boolean(body.killSwitchCancelPendingOrdersOnTrigger);
    }

    logger.info('SYSTEM', 'System settings updated by user');

    return NextResponse.json({
      success: true,
      message: 'System settings saved successfully',
      data: s,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, mode, confirmationKey } = body;

    // Action: Change Trading Mode (PAPER / LIVE / BACKTEST)
    if (action === 'SET_MODE') {
      if (!mode || !['PAPER', 'LIVE', 'BACKTEST'].includes(mode)) {
        return NextResponse.json({ success: false, error: 'Invalid mode. Allowed: PAPER, LIVE, BACKTEST' }, { status: 400 });
      }

      if (mode === 'LIVE') {
        if (confirmationKey !== 'I_CONFIRM_LIVE_REAL_MONEY_TRADING') {
          return NextResponse.json(
            {
              success: false,
              error: 'LIVE trading mode requires explicit manual confirmation phrase "I_CONFIRM_LIVE_REAL_MONEY_TRADING".',
            },
            { status: 400 }
          );
        }

        tradingStore.systemSettings.tradingMode = 'LIVE';
        tradingStore.systemSettings.liveTradingConfirmed = true;
        tradingStore.systemSettings.liveTradingConfirmedAt = new Date().toISOString();
        logger.warn('SYSTEM', '⚠️ LIVE REAL-MONEY TRADING MODE ACTIVATED. All verified strategy orders will be routed to DhanHQ.');
      } else {
        tradingStore.systemSettings.tradingMode = mode;
        tradingStore.systemSettings.liveTradingConfirmed = false;
        logger.info('SYSTEM', `Trading mode switched to ${mode}. Broker orders isolated.`);
      }

      return NextResponse.json({
        success: true,
        message: `Trading mode updated to ${mode}`,
        tradingMode: tradingStore.systemSettings.tradingMode,
        liveTradingConfirmed: tradingStore.systemSettings.liveTradingConfirmed,
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
