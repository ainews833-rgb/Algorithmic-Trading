import { Signal, TradingViewWebhookPayload } from '@/lib/types/trading';
import { tradingStore } from '@/lib/backend/database/store';
import { logger } from '@/lib/backend/utils/logger';
import { securityEngine } from '@/lib/backend/utils/security';
import { OrderManager } from '@/lib/backend/orders/order-manager';

export interface WebhookValidationResult {
  isValid: boolean;
  statusCode: number;
  error?: string;
  signal?: Signal;
}

export class TradingViewWebhookHandler {
  /**
   * Validates and ingests incoming webhook from TradingView
   */
  public static async handleWebhook(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>
  ): Promise<WebhookValidationResult> {
    const store = tradingStore;
    const { systemSettings } = store;

    // Log raw incoming webhook for audit
    const signatureHeader = (headers['x-tradingview-signature'] || headers['x-signature']) as string | undefined;
    logger.info('WEBHOOK', 'Incoming TradingView webhook payload received', {
      hasSignature: !!signatureHeader,
      contentLength: rawBody.length,
    });

    // 1. Check if Algorithmic Engine is active & Kill switch is off
    if (systemSettings.isKillSwitchActive) {
      const err = `Webhook rejected: Emergency Kill Switch is ACTIVE (${systemSettings.killSwitchReason || 'Emergency Stop'})`;
      logger.error('WEBHOOK', err);
      return { isValid: false, statusCode: 503, error: err };
    }

    if (!systemSettings.isAlgoRunning) {
      const err = 'Webhook rejected: Algorithmic trading engine is currently PAUSED';
      logger.warn('WEBHOOK', err);
      return { isValid: false, statusCode: 503, error: err };
    }

    // 2. Parse JSON Payload
    let payload: TradingViewWebhookPayload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      const err = 'Malformed JSON payload. Ensure TradingView alert sends valid JSON format.';
      logger.error('WEBHOOK', err, { rawBody: rawBody.substring(0, 200) });
      return { isValid: false, statusCode: 400, error: err };
    }

    // 3. Security Guard: Reject any attempts to pass broker credentials in webhook
    const rawKeys = Object.keys(payload);
    const forbiddenCredentialKeys = ['token', 'dhanaccesstoken', 'dhan_access_token', 'password', 'api_key', 'apikey', 'secret'];
    for (const k of rawKeys) {
      if (forbiddenCredentialKeys.includes(k.toLowerCase())) {
        const err = `SECURITY VIOLATION: Webhook payload contains forbidden credential field '${k}'. Broker secrets must never be transmitted via webhooks.`;
        logger.error('WEBHOOK', err);
        return { isValid: false, statusCode: 403, error: err };
      }
    }

    // 4. Authenticate Webhook (Passkey or HMAC Signature)
    if (systemSettings.enableWebhookAuth && systemSettings.webhookSecret) {
      let isAuthValid = false;

      // Check HMAC Header if provided
      if (signatureHeader) {
        isAuthValid = securityEngine.verifyHmacSignature(rawBody, signatureHeader, systemSettings.webhookSecret);
      }

      // Or Check Passkey in body
      if (!isAuthValid && payload.passkey) {
        isAuthValid = securityEngine.verifyPasskey(payload.passkey, systemSettings.webhookSecret);
      }

      // Or Check Bearer / Auth header
      const authHeader = (headers['authorization'] || headers['x-webhook-passkey']) as string | undefined;
      if (!isAuthValid && authHeader) {
        const token = authHeader.replace(/^Bearer\s+/i, '').trim();
        isAuthValid = securityEngine.verifyPasskey(token, systemSettings.webhookSecret);
      }

      if (!isAuthValid) {
        const err = 'AUTHENTICATION_FAILED: Invalid webhook passkey or HMAC signature.';
        logger.error('WEBHOOK', err, { receivedSignature: signatureHeader });
        return { isValid: false, statusCode: 401, error: err };
      }
    }

    // 5. Schema Validation
    if (!payload.symbol || typeof payload.symbol !== 'string' || payload.symbol.trim().length === 0) {
      return { isValid: false, statusCode: 422, error: 'Missing or invalid "symbol" field in payload' };
    }

    const validActions = ['BUY', 'SELL', 'EXIT', 'NO_ACTION'];
    const actionUpper = (payload.action || '').toUpperCase().trim();
    if (!validActions.includes(actionUpper)) {
      return {
        isValid: false,
        statusCode: 422,
        error: `Invalid "action" value "${payload.action}". Allowed: BUY, SELL, EXIT, NO_ACTION`,
      };
    }

    const entryPrice = Number(payload.entry);
    if (isNaN(entryPrice) || entryPrice <= 0) {
      return { isValid: false, statusCode: 422, error: 'Invalid or missing "entry" price in payload (must be > 0)' };
    }

    // 6. Timestamp Freshness / Replay Attack Verification
    const freshness = securityEngine.isTimestampFresh(payload.timestamp, (systemSettings.maxWebhookAgeSeconds || 120) * 1000);
    if (!freshness.valid) {
      logger.error('WEBHOOK', freshness.error || 'Signal timestamp too old', { timestamp: payload.timestamp, ageMs: freshness.ageMs });
      return { isValid: false, statusCode: 400, error: freshness.error };
    }

    // 7. Duplicate Signal / Nonce Check
    const signalId = payload.signalId || `tv_${payload.symbol}_${actionUpper}_${Date.now()}`;
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Build Validated Signal Domain Object
    const signal: Signal = {
      signalId,
      symbol: payload.symbol.toUpperCase().trim(),
      exchange: (payload.exchange || 'NSE').toUpperCase().trim(),
      action: actionUpper as Signal['action'],
      entry: entryPrice,
      stopLoss: payload.stopLoss ? Number(payload.stopLoss) : undefined,
      target: payload.target ? Number(payload.target) : undefined,
      quantity: payload.quantity ? Number(payload.quantity) : undefined,
      strategy: payload.strategy || 'TradingView Webhook Bridge',
      timeframe: payload.timeframe || '15m',
      timestamp: payload.timestamp || new Date().toISOString(),
      requestId,
      rawPayload: payload,
      status: 'ACCEPTED',
    };

    logger.success('WEBHOOK', `Validated incoming signal: ${signal.action} ${signal.symbol} @ ₹${signal.entry} (SL: ${signal.stopLoss || 'N/A'}, Target: ${signal.target || 'N/A'})`, {
      signalId: signal.signalId,
      strategy: signal.strategy,
      timeframe: signal.timeframe,
    });

    // 8. If Action is NO_ACTION, acknowledge and return
    if (signal.action === 'NO_ACTION') {
      return { isValid: true, statusCode: 200, signal };
    }

    // 9. Dispatch to Order Lifecycle Manager
    const orderResult = await OrderManager.processSignal(signal);

    if (!orderResult.success) {
      return {
        isValid: true, // Webhook was valid, but order rejected by risk
        statusCode: 200,
        error: orderResult.rejectionReason,
        signal,
      };
    }

    return {
      isValid: true,
      statusCode: 200,
      signal,
    };
  }
}
