import { NextRequest, NextResponse } from 'next/server';
import { TradingViewWebhookHandler } from '@/lib/backend/webhooks/tradingview-handler';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const headers: Record<string, string | string[] | undefined> = {};

    req.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });

    const result = await TradingViewWebhookHandler.handleWebhook(rawBody, headers);

    if (!result.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
          timestamp: new Date().toISOString(),
        },
        { status: result.statusCode }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Signal accepted and processed through risk and execution engine',
        signal: result.signal,
        timestamp: new Date().toISOString(),
      },
      { status: result.statusCode }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: `Internal webhook processing error: ${err.message}`,
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
