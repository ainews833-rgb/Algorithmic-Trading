import {
  Order,
  Position,
  Signal,
  TradeJournalEntry,
  RiskConfig,
  SystemSettings,
  DailyStats,
  StrategyDefinition,
  DhanAccountFunds,
  TradingMode,
} from '@/lib/types/trading';

/**
 * Unified Backend Persistence Store
 * Maintains atomic in-memory state with server session caching and Firestore ready adapter.
 */
export class TradingDataStore {
  public riskConfig: RiskConfig;
  public systemSettings: SystemSettings;
  public dailyStats: DailyStats;
  public signals: Signal[] = [];
  public orders: Order[] = [];
  public positions: Position[] = [];
  public tradeJournal: TradeJournalEntry[] = [];
  public strategies: StrategyDefinition[] = [];
  public paperFunds: DhanAccountFunds;

  constructor() {
    // 1. Initial Risk Configuration
    this.riskConfig = {
      totalTradingCapital: 500000,
      maxCapitalPerTrade: 100000,
      maxRiskPerTradePercent: 1.0, // 1% per trade = ₹5,000
      maxRiskPerTradeAmount: 5000,
      maxDailyLoss: 15000,        // ₹15,000 max daily loss
      maxDailyTrades: 12,
      maxOpenPositions: 4,
      maxPositionSizeUnits: 500,
      maxSimultaneousExposure: 250000,
      minRiskRewardRatio: 1.5,
      tradingSessionStart: '09:15',
      tradingSessionEnd: '15:15',
      maxConsecutiveLosses: 3,
      positionSizingMethod: 'PERCENT_RISK',
      fixedQuantity: 25,
      fixedCapitalAmount: 50000,
      percentCapital: 10,
      enforceSessionHours: false, // Default false for paper/test flexibility
    };

    // 2. Initial System Settings
    this.systemSettings = {
      tradingMode: 'PAPER',
      isAlgoRunning: true,
      isKillSwitchActive: false,
      killSwitchClosePositionsOnTrigger: true,
      killSwitchCancelPendingOrdersOnTrigger: true,
      defaultOrderType: 'MARKET',
      defaultProductType: 'INTRADAY',
      webhookSecret: process.env.TRADINGVIEW_WEBHOOK_SECRET || 'tv_secret_live_8923a1',
      enableWebhookAuth: true,
      maxWebhookAgeSeconds: 120,
      dhanClientId: process.env.DHAN_CLIENT_ID || '',
      dhanAccessToken: process.env.DHAN_ACCESS_TOKEN || '',
      dhanBaseUrl: process.env.DHAN_API_BASE_URL || 'https://api.dhan.co/v2',
      liveTradingConfirmed: false,
    };

    // 3. Daily Stats for current date
    const todayStr = new Date().toISOString().split('T')[0];
    this.dailyStats = {
      date: todayStr,
      todayPnL: 3850.0,
      tradesCount: 4,
      winningTrades: 3,
      losingTrades: 1,
      consecutiveLosses: 0,
      isDailyLossLimitBreached: false,
      isMaxTradesLimitReached: false,
      isConsecutiveLossLimitReached: false,
      capitalDeployed: 87500,
    };

    // 4. Initial Paper Account Funds
    this.paperFunds = {
      availableBalance: 485600.0,
      utilizedMargin: 42500.0,
      collateralAmount: 0,
      withdrawableAmount: 485600.0,
      isMock: true,
      lastUpdated: new Date().toISOString(),
    };

    // 5. Initialize Pluggable Strategies
    this.initStrategies();

    // 6. Seed Realistic Initial Positions, Orders, Signals & Historical Journal
    this.seedInitialData();
  }

  private initStrategies() {
    this.strategies = [
      {
        id: 'strat_tv_webhook',
        name: 'TradingView Webhook Bridge',
        description: 'Routes incoming authenticated PineScript webhook alerts directly to risk check and order execution pipeline.',
        timeframe: '5m / 15m',
        symbols: ['NIFTY', 'BANKNIFTY', 'RELIANCE', 'TCS', 'HDFCBANK'],
        isEnabled: true,
        type: 'WEBHOOK_DRIVEN',
        parameters: {
          requireStopLoss: true,
          requireTarget: true,
          allowShorts: true,
          maxOrdersPerHour: 10,
        },
        performance: {
          totalTrades: 34,
          winRate: 64.7,
          totalPnL: 42800,
          profitFactor: 2.15,
        },
      },
      {
        id: 'strat_ema_breakout',
        name: 'EMA 9/21 Dynamic Cross',
        description: 'Intraday momentum strategy based on Exponential Moving Average cross with volume filter and ATR trailing stop.',
        timeframe: '5m',
        symbols: ['RELIANCE', 'INFY', 'ICICIBANK', 'TATAMOTORS'],
        isEnabled: true,
        type: 'BUILTIN',
        parameters: {
          fastEma: 9,
          slowEma: 21,
          atrMultiplier: 1.5,
          volumeThresholdMultiplier: 1.2,
        },
        performance: {
          totalTrades: 28,
          winRate: 60.7,
          totalPnL: 28400,
          profitFactor: 1.85,
        },
      },
      {
        id: 'strat_orb_930',
        name: 'Opening Range Breakout (ORB)',
        description: 'High-probability 15-minute Opening Range Breakout strategy executed between 09:30 AM and 11:30 AM IST.',
        timeframe: '15m',
        symbols: ['NIFTY', 'BANKNIFTY'],
        isEnabled: true,
        type: 'BUILTIN',
        parameters: {
          rangeDurationMinutes: 15,
          bufferPercent: 0.1,
          exitTime: '15:10',
        },
        performance: {
          totalTrades: 19,
          winRate: 68.4,
          totalPnL: 36200,
          profitFactor: 2.4,
        },
      },
      {
        id: 'strat_supertrend_mtf',
        name: 'Multi-Timeframe Supertrend',
        description: 'Trend following system combining 15m trend confirmation with 3m entry timing.',
        timeframe: '15m / 3m',
        symbols: ['TATAMOTORS', 'SBIN', 'LT'],
        isEnabled: false,
        type: 'BUILTIN',
        parameters: {
          atrPeriod: 10,
          multiplier: 3.0,
        },
        performance: {
          totalTrades: 14,
          winRate: 57.1,
          totalPnL: 14600,
          profitFactor: 1.62,
        },
      },
    ];
  }

  private seedInitialData() {
    const now = Date.now();
    const iso = (offsetMs: number) => new Date(now - offsetMs).toISOString();

    // Seed Active Open Positions
    this.positions = [
      {
        positionId: 'pos_reliance_01',
        symbol: 'RELIANCE',
        exchange: 'NSE',
        side: 'LONG',
        quantity: 30,
        averageEntryPrice: 1445.5,
        currentPrice: 1462.8,
        stopLoss: 1425.0,
        target: 1495.0,
        unrealizedPnL: (1462.8 - 1445.5) * 30, // +519.0
        unrealizedPnLPercent: ((1462.8 - 1445.5) / 1445.5) * 100,
        realizedPnL: 0,
        entryTime: iso(45 * 60 * 1000),
        lastUpdated: iso(1 * 60 * 1000),
        tradingMode: 'PAPER',
        strategyName: 'TradingView Webhook Bridge',
        tradeId: 'tr_rel_live_01',
        productType: 'INTRADAY',
      },
      {
        positionId: 'pos_tatamotors_02',
        symbol: 'TATAMOTORS',
        exchange: 'NSE',
        side: 'LONG',
        quantity: 75,
        averageEntryPrice: 712.4,
        currentPrice: 720.1,
        stopLoss: 698.0,
        target: 742.0,
        unrealizedPnL: (720.1 - 712.4) * 75, // +577.5
        unrealizedPnLPercent: ((720.1 - 712.4) / 712.4) * 100,
        realizedPnL: 0,
        entryTime: iso(90 * 60 * 1000),
        lastUpdated: iso(2 * 60 * 1000),
        tradingMode: 'PAPER',
        strategyName: 'EMA 9/21 Dynamic Cross',
        tradeId: 'tr_tatamotors_02',
        productType: 'INTRADAY',
      },
    ];

    // Seed Orders
    this.orders = [
      {
        orderId: 'ord_9012_rel',
        clientOrderId: 'cl_rel_101',
        brokerOrderId: 'DHAN_SIM_98762',
        signalId: 'sig_rel_101',
        symbol: 'RELIANCE',
        exchange: 'NSE',
        side: 'BUY',
        orderType: 'MARKET',
        productType: 'INTRADAY',
        quantity: 30,
        filledQuantity: 30,
        price: 1445.5,
        averageFillPrice: 1445.5,
        status: 'FILLED',
        tradingMode: 'PAPER',
        strategyName: 'TradingView Webhook Bridge',
        createdAt: iso(45 * 60 * 1000),
        updatedAt: iso(45 * 60 * 1000 - 500),
        statusMessage: 'Paper order filled completely at 1445.50',
        stopLoss: 1425.0,
        target: 1495.0,
        charges: 38.45,
        executionHistory: [
          { fromStatus: 'NONE', toStatus: 'SIGNAL_RECEIVED', timestamp: iso(45 * 60 * 1000 + 400), message: 'Webhook signal ingested' },
          { fromStatus: 'SIGNAL_RECEIVED', toStatus: 'VALIDATING', timestamp: iso(45 * 60 * 1000 + 350), message: 'Schema and passkey valid' },
          { fromStatus: 'VALIDATING', toStatus: 'RISK_CHECK', timestamp: iso(45 * 60 * 1000 + 300), message: 'Risk limits passed. Sized to 30 qty.' },
          { fromStatus: 'RISK_CHECK', toStatus: 'ORDER_SENT', timestamp: iso(45 * 60 * 1000 + 200), message: 'Routed to paper simulation broker' },
          { fromStatus: 'ORDER_SENT', toStatus: 'FILLED', timestamp: iso(45 * 60 * 1000), message: 'Execution filled at 1445.50' },
        ],
      },
      {
        orderId: 'ord_9011_tm',
        clientOrderId: 'cl_tm_102',
        brokerOrderId: 'DHAN_SIM_98761',
        signalId: 'sig_tm_102',
        symbol: 'TATAMOTORS',
        exchange: 'NSE',
        side: 'BUY',
        orderType: 'MARKET',
        productType: 'INTRADAY',
        quantity: 75,
        filledQuantity: 75,
        price: 712.4,
        averageFillPrice: 712.4,
        status: 'FILLED',
        tradingMode: 'PAPER',
        strategyName: 'EMA 9/21 Dynamic Cross',
        createdAt: iso(90 * 60 * 1000),
        updatedAt: iso(90 * 60 * 1000 - 400),
        statusMessage: 'Paper order filled completely at 712.40',
        stopLoss: 698.0,
        target: 742.0,
        charges: 42.1,
        executionHistory: [
          { fromStatus: 'NONE', toStatus: 'SIGNAL_RECEIVED', timestamp: iso(90 * 60 * 1000 + 300) },
          { fromStatus: 'SIGNAL_RECEIVED', toStatus: 'RISK_CHECK', timestamp: iso(90 * 60 * 1000 + 200) },
          { fromStatus: 'RISK_CHECK', toStatus: 'FILLED', timestamp: iso(90 * 60 * 1000) },
        ],
      },
      {
        orderId: 'ord_9010_infy_rej',
        clientOrderId: 'cl_infy_103',
        signalId: 'sig_infy_103',
        symbol: 'INFY',
        exchange: 'NSE',
        side: 'BUY',
        orderType: 'MARKET',
        productType: 'INTRADAY',
        quantity: 200,
        filledQuantity: 0,
        price: 1850.0,
        status: 'REJECTED',
        tradingMode: 'PAPER',
        strategyName: 'Opening Range Breakout (ORB)',
        createdAt: iso(150 * 60 * 1000),
        updatedAt: iso(150 * 60 * 1000),
        rejectionReason: 'Risk limit breached: Requested capital ₹370,000 exceeds maximum capital per trade limit ₹100,000',
        executionHistory: [
          { fromStatus: 'NONE', toStatus: 'SIGNAL_RECEIVED', timestamp: iso(150 * 60 * 1000 + 200) },
          { fromStatus: 'SIGNAL_RECEIVED', toStatus: 'RISK_CHECK', timestamp: iso(150 * 60 * 1000 + 100) },
          { fromStatus: 'RISK_CHECK', toStatus: 'REJECTED', timestamp: iso(150 * 60 * 1000), message: 'Rejected by Pre-Trade Risk Engine' },
        ],
      },
    ];

    // Seed Signals
    this.signals = [
      {
        signalId: 'sig_rel_101',
        symbol: 'RELIANCE',
        exchange: 'NSE',
        action: 'BUY',
        entry: 1445.5,
        stopLoss: 1425.0,
        target: 1495.0,
        quantity: 30,
        strategy: 'TradingView Webhook Bridge',
        timeframe: '15m',
        timestamp: iso(45 * 60 * 1000),
        requestId: 'req_tv_rel_9921',
        status: 'EXECUTED',
      },
      {
        signalId: 'sig_tm_102',
        symbol: 'TATAMOTORS',
        exchange: 'NSE',
        action: 'BUY',
        entry: 712.4,
        stopLoss: 698.0,
        target: 742.0,
        quantity: 75,
        strategy: 'EMA 9/21 Dynamic Cross',
        timeframe: '5m',
        timestamp: iso(90 * 60 * 1000),
        requestId: 'req_ema_tm_8812',
        status: 'EXECUTED',
      },
      {
        signalId: 'sig_infy_103',
        symbol: 'INFY',
        exchange: 'NSE',
        action: 'BUY',
        entry: 1850.0,
        stopLoss: 1830.0,
        target: 1895.0,
        quantity: 200,
        strategy: 'Opening Range Breakout (ORB)',
        timeframe: '15m',
        timestamp: iso(150 * 60 * 1000),
        requestId: 'req_orb_infy_7741',
        status: 'REJECTED',
        rejectionReason: 'Exceeded max capital per trade limit',
      },
    ];

    // Seed Comprehensive Trade Journal Entries (for real analytics)
    this.tradeJournal = [
      {
        tradeId: 'tr_hdfc_01',
        date: '2026-08-24',
        symbol: 'HDFCBANK',
        exchange: 'NSE',
        strategy: 'TradingView Webhook Bridge',
        direction: 'LONG',
        entryPrice: 1620.0,
        exitPrice: 1652.5,
        stopLoss: 1605.0,
        target: 1650.0,
        quantity: 60,
        grossPnL: (1652.5 - 1620.0) * 60, // +1950.0
        charges: 58.2,
        netPnL: 1891.8,
        rMultiple: 2.17, // (32.5 / 15)
        durationMinutes: 42,
        entryTime: '2026-08-24T09:35:00Z',
        exitTime: '2026-08-24T10:17:00Z',
        status: 'WIN',
        reasonForEntry: 'Breakout above 15m consolidation with high volume alert',
        reasonForExit: 'Hit primary Target 1 at 1650+',
        tradingMode: 'PAPER',
        tags: ['BREAKOUT', 'HIGH_VOLUME', 'TARGET_HIT'],
      },
      {
        tradeId: 'tr_tcs_02',
        date: '2026-08-24',
        symbol: 'TCS',
        exchange: 'NSE',
        strategy: 'Opening Range Breakout (ORB)',
        direction: 'LONG',
        entryPrice: 4120.0,
        exitPrice: 4165.0,
        stopLoss: 4095.0,
        target: 4170.0,
        quantity: 25,
        grossPnL: (4165.0 - 4120.0) * 25, // +1125.0
        charges: 64.5,
        netPnL: 1060.5,
        rMultiple: 1.8,
        durationMinutes: 55,
        entryTime: '2026-08-24T09:45:00Z',
        exitTime: '2026-08-24T10:40:00Z',
        status: 'WIN',
        reasonForEntry: '15m ORB High cross with sector strength',
        reasonForExit: 'Trailing SL locked at +1.8R',
        tradingMode: 'PAPER',
        tags: ['ORB', 'IT_SECTOR'],
      },
      {
        tradeId: 'tr_sbin_03',
        date: '2026-08-24',
        symbol: 'SBIN',
        exchange: 'NSE',
        strategy: 'EMA 9/21 Dynamic Cross',
        direction: 'LONG',
        entryPrice: 825.0,
        exitPrice: 818.0,
        stopLoss: 818.0,
        target: 840.0,
        quantity: 120,
        grossPnL: (818.0 - 825.0) * 120, // -840.0
        charges: 41.2,
        netPnL: -881.2,
        rMultiple: -1.0,
        durationMinutes: 18,
        entryTime: '2026-08-24T11:10:00Z',
        exitTime: '2026-08-24T11:28:00Z',
        status: 'LOSS',
        reasonForEntry: 'Fast 9 EMA crossed above 21 EMA',
        reasonForExit: 'Hit Stop Loss at 818.00 cleanly',
        tradingMode: 'PAPER',
        tags: ['EMA_CROSS', 'SL_HIT'],
      },
      {
        tradeId: 'tr_nifty_04',
        date: '2026-08-24',
        symbol: 'NIFTY',
        exchange: 'NFO',
        strategy: 'TradingView Webhook Bridge',
        direction: 'LONG',
        entryPrice: 24800.0,
        exitPrice: 24860.0,
        stopLoss: 24750.0,
        target: 24900.0,
        quantity: 50,
        grossPnL: (24860.0 - 24800.0) * 50, // +3000.0
        charges: 88.0,
        netPnL: 2912.0,
        rMultiple: 1.2,
        durationMinutes: 35,
        entryTime: '2026-08-24T13:05:00Z',
        exitTime: '2026-08-24T13:40:00Z',
        status: 'WIN',
        reasonForEntry: 'Vwap bounce + RSI divergence webhook signal',
        reasonForExit: 'Partial target reached before European close',
        tradingMode: 'PAPER',
        tags: ['INDEX', 'VWAP_BOUNCE'],
      },
      // Previous days' trades for rich analytics
      {
        tradeId: 'tr_hist_05',
        date: '2026-08-21',
        symbol: 'RELIANCE',
        exchange: 'NSE',
        strategy: 'TradingView Webhook Bridge',
        direction: 'LONG',
        entryPrice: 1430.0,
        exitPrice: 1465.0,
        stopLoss: 1410.0,
        target: 1470.0,
        quantity: 40,
        grossPnL: 1400.0,
        charges: 45.0,
        netPnL: 1355.0,
        rMultiple: 1.75,
        durationMinutes: 65,
        entryTime: '2026-08-21T10:00:00Z',
        exitTime: '2026-08-21T11:05:00Z',
        status: 'WIN',
        reasonForEntry: 'Breakout above daily pivot',
        reasonForExit: 'Target 1 achieved',
        tradingMode: 'PAPER',
      },
      {
        tradeId: 'tr_hist_06',
        date: '2026-08-21',
        symbol: 'INFY',
        exchange: 'NSE',
        strategy: 'EMA 9/21 Dynamic Cross',
        direction: 'LONG',
        entryPrice: 1820.0,
        exitPrice: 1805.0,
        stopLoss: 1805.0,
        target: 1850.0,
        quantity: 50,
        grossPnL: -750.0,
        charges: 36.0,
        netPnL: -786.0,
        rMultiple: -1.0,
        durationMinutes: 24,
        entryTime: '2026-08-21T11:45:00Z',
        exitTime: '2026-08-21T12:09:00Z',
        status: 'LOSS',
        reasonForEntry: 'EMA Cross confirmation',
        reasonForExit: 'Stop loss triggered',
        tradingMode: 'PAPER',
      },
      {
        tradeId: 'tr_hist_07',
        date: '2026-08-22',
        symbol: 'TATAMOTORS',
        exchange: 'NSE',
        strategy: 'Opening Range Breakout (ORB)',
        direction: 'LONG',
        entryPrice: 695.0,
        exitPrice: 715.0,
        stopLoss: 685.0,
        target: 715.0,
        quantity: 100,
        grossPnL: 2000.0,
        charges: 48.0,
        netPnL: 1952.0,
        rMultiple: 2.0,
        durationMinutes: 70,
        entryTime: '2026-08-22T09:30:00Z',
        exitTime: '2026-08-22T10:40:00Z',
        status: 'WIN',
        reasonForEntry: 'Clean 15m ORB range break',
        reasonForExit: '2R Target hit',
        tradingMode: 'PAPER',
      },
    ];
  }

  // Update real-time price tick simulation for open positions
  public updateMarketTick(symbol: string, newPrice: number) {
    for (const pos of this.positions) {
      if (pos.symbol === symbol) {
        pos.currentPrice = newPrice;
        pos.lastUpdated = new Date().toISOString();
        if (pos.side === 'LONG') {
          pos.unrealizedPnL = (newPrice - pos.averageEntryPrice) * pos.quantity;
          pos.unrealizedPnLPercent = ((newPrice - pos.averageEntryPrice) / pos.averageEntryPrice) * 100;
        } else {
          pos.unrealizedPnL = (pos.averageEntryPrice - newPrice) * pos.quantity;
          pos.unrealizedPnLPercent = ((pos.averageEntryPrice - newPrice) / pos.averageEntryPrice) * 100;
        }
      }
    }
  }
}

const globalForStore = global as unknown as { tradingStoreInstance?: TradingDataStore };
export const tradingStore = globalForStore.tradingStoreInstance || new TradingDataStore();
if (process.env.NODE_ENV !== 'production') globalForStore.tradingStoreInstance = tradingStore;
