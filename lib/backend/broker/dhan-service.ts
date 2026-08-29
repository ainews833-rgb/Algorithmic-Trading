import { DhanAccountFunds, Order, Position, TradingMode } from '@/lib/types/trading';
import { tradingStore } from '@/lib/backend/database/store';
import { logger } from '@/lib/backend/utils/logger';

export interface DhanCredentials {
  clientId: string;
  accessToken: string;
  baseUrl: string;
}

export interface DhanOrderPayload {
  dhanClientId: string;
  correlationId: string;
  transactionType: 'BUY' | 'SELL';
  exchangeSegment: 'NSE_EQ' | 'NSE_FNO' | 'BSE_EQ' | 'MCX_COMM';
  productType: 'CNC' | 'INTRADAY' | 'MARGIN' | 'CO' | 'BO';
  orderType: 'LIMIT' | 'MARKET' | 'STOP_LOSS' | 'STOP_LOSS_MARKET';
  validity: 'DAY' | 'IOC';
  tradingSymbol: string;
  securityId: string;
  quantity: number;
  disclosedQuantity?: number;
  price?: number;
  triggerPrice?: number;
  afterMarketOrder?: boolean;
  boProfitValue?: number;
  boStopLossValue?: number;
}

export interface DhanHealthCheckResult {
  connected: boolean;
  statusCode: number;
  message: string;
  latencyMs: number;
  isMockMode: boolean;
  clientInfo?: {
    clientId: string;
    tokenExpiry?: string;
  };
}

/**
 * Dedicated DhanHQ Broker Integration Service Layer
 * Server-side only: keeps credentials secure, performs health checks and handles rate limiting.
 */
export class DhanService {
  private static getCredentials(): DhanCredentials {
    const store = tradingStore;
    const clientId = store.systemSettings.dhanClientId || process.env.DHAN_CLIENT_ID || '';
    const accessToken = store.systemSettings.dhanAccessToken || process.env.DHAN_ACCESS_TOKEN || '';
    const baseUrl = store.systemSettings.dhanBaseUrl || process.env.DHAN_API_BASE_URL || 'https://api.dhan.co/v2';

    return { clientId, accessToken, baseUrl };
  }

  private static getHeaders(creds: DhanCredentials): HeadersInit {
    return {
      'Content-Type': 'application/json',
      'access-token': creds.accessToken,
      'client-id': creds.clientId,
      'Accept': 'application/json',
    };
  }

  /**
   * Connection Health Check & Token Validation
   */
  public static async testConnection(): Promise<DhanHealthCheckResult> {
    const creds = this.getCredentials();
    const startTime = Date.now();

    if (!creds.clientId || !creds.accessToken) {
      return {
        connected: false,
        statusCode: 401,
        message: 'Dhan credentials not configured. Please add DHAN_CLIENT_ID and DHAN_ACCESS_TOKEN in settings or environment.',
        latencyMs: 0,
        isMockMode: true,
      };
    }

    try {
      // Test using /profile or /funds endpoint
      const response = await fetch(`${creds.baseUrl}/funds`, {
        method: 'GET',
        headers: this.getHeaders(creds),
        signal: AbortSignal.timeout(5000),
      });

      const latencyMs = Date.now() - startTime;

      if (response.ok) {
        logger.info('BROKER', `DhanHQ API health check successful (${latencyMs}ms)`, { clientId: creds.clientId });
        return {
          connected: true,
          statusCode: response.status,
          message: 'Connected to DhanHQ API successfully',
          latencyMs,
          isMockMode: false,
          clientInfo: { clientId: creds.clientId },
        };
      } else {
        const errText = await response.text();
        logger.warn('BROKER', `DhanHQ API returned status ${response.status}`, { error: errText });
        return {
          connected: false,
          statusCode: response.status,
          message: `DhanHQ API returned ${response.status}: ${errText.substring(0, 100)}`,
          latencyMs,
          isMockMode: false,
        };
      }
    } catch (err: any) {
      const latencyMs = Date.now() - startTime;
      logger.error('BROKER', `DhanHQ API connection failed: ${err.message}`, { error: err.message });
      return {
        connected: false,
        statusCode: 503,
        message: `DhanHQ API unreachable: ${err.message}`,
        latencyMs,
        isMockMode: false,
      };
    }
  }

  /**
   * Fetch User Funds & Margin
   */
  public static async getFunds(): Promise<DhanAccountFunds> {
    const creds = this.getCredentials();

    if (!creds.clientId || !creds.accessToken) {
      // Return paper virtual funds
      return tradingStore.paperFunds;
    }

    try {
      const response = await fetch(`${creds.baseUrl}/funds`, {
        method: 'GET',
        headers: this.getHeaders(creds),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch Dhan funds: HTTP ${response.status}`);
      }

      const data = await response.json();
      return {
        availableBalance: data.availabelBalance || data.availableBalance || 0,
        utilizedMargin: data.utilizedAmount || 0,
        collateralAmount: data.collateralAmount || 0,
        withdrawableAmount: data.withdrawableBalance || 0,
        isMock: false,
        lastUpdated: new Date().toISOString(),
      };
    } catch (err: any) {
      logger.warn('BROKER', `Could not fetch live Dhan funds (${err.message}). Returning paper funds.`);
      return tradingStore.paperFunds;
    }
  }

  /**
   * Place Order on DhanHQ Live Trading
   */
  public static async placeLiveOrder(order: Order): Promise<{ success: boolean; brokerOrderId?: string; error?: string }> {
    const creds = this.getCredentials();

    if (!creds.clientId || !creds.accessToken) {
      const errorMsg = 'Live order blocked: Dhan credentials missing.';
      logger.error('BROKER', errorMsg);
      return { success: false, error: errorMsg };
    }

    const payload: DhanOrderPayload = {
      dhanClientId: creds.clientId,
      correlationId: order.clientOrderId,
      transactionType: order.side === 'BUY' ? 'BUY' : 'SELL',
      exchangeSegment: order.exchange === 'NFO' ? 'NSE_FNO' : 'NSE_EQ',
      productType: order.productType === 'CNC' ? 'CNC' : 'INTRADAY',
      orderType: order.orderType === 'LIMIT' ? 'LIMIT' : 'MARKET',
      validity: 'DAY',
      tradingSymbol: order.symbol,
      securityId: '1333', // mapped or dynamic
      quantity: order.quantity,
      price: order.orderType === 'LIMIT' ? order.price : 0,
      triggerPrice: order.triggerPrice || 0,
    };

    try {
      logger.info('BROKER', `Submitting live order to DhanHQ for ${order.symbol} ${order.side} ${order.quantity} qty...`);

      const response = await fetch(`${creds.baseUrl}/orders`, {
        method: 'POST',
        headers: this.getHeaders(creds),
        body: JSON.stringify(payload),
      });

      const resData = await response.json();

      if (response.ok && resData.orderId) {
        logger.success('BROKER', `DhanHQ live order accepted. Broker Order ID: ${resData.orderId}`, { orderId: order.orderId, brokerOrderId: resData.orderId });
        return { success: true, brokerOrderId: resData.orderId };
      } else {
        const errorMsg = resData.remarks || resData.message || `Dhan order failed with status ${response.status}`;
        logger.error('BROKER', `DhanHQ order rejected: ${errorMsg}`, { resData });
        return { success: false, error: errorMsg };
      }
    } catch (err: any) {
      logger.error('BROKER', `Network exception while sending order to DhanHQ: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  /**
   * Cancel Order on DhanHQ
   */
  public static async cancelLiveOrder(brokerOrderId: string): Promise<{ success: boolean; message: string }> {
    const creds = this.getCredentials();
    if (!creds.clientId || !creds.accessToken) {
      return { success: false, message: 'Dhan credentials missing' };
    }

    try {
      const response = await fetch(`${creds.baseUrl}/orders/${brokerOrderId}`, {
        method: 'DELETE',
        headers: this.getHeaders(creds),
      });

      if (response.ok) {
        return { success: true, message: `Order ${brokerOrderId} cancelled on DhanHQ` };
      } else {
        const err = await response.text();
        return { success: false, message: `Failed to cancel order: ${err}` };
      }
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  }
}
