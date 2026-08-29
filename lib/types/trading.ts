/**
 * Core Domain Types for Private Personal Algorithmic Trading Platform
 */

export type TradingMode = 'PAPER' | 'LIVE' | 'BACKTEST';

export type SignalAction = 'BUY' | 'SELL' | 'EXIT' | 'NO_ACTION';

export type OrderType = 'MARKET' | 'LIMIT' | 'SL_MARKET' | 'SL_LIMIT';

export type ProductType = 'INTRADAY' | 'CNC' | 'MARGIN';

export type OrderSide = 'BUY' | 'SELL';

export type OrderStatus =
  | 'SIGNAL_RECEIVED'
  | 'VALIDATING'
  | 'RISK_CHECK'
  | 'ORDER_PENDING'
  | 'ORDER_SENT'
  | 'ORDER_ACKNOWLEDGED'
  | 'PARTIALLY_FILLED'
  | 'FILLED'
  | 'REJECTED'
  | 'CANCELLED';

export type PositionSide = 'LONG' | 'SHORT';

export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS' | 'DEBUG';

export type LogCategory =
  | 'WEBHOOK'
  | 'SIGNAL'
  | 'RISK'
  | 'ORDER'
  | 'POSITION'
  | 'BROKER'
  | 'EMERGENCY'
  | 'SYSTEM'
  | 'STRATEGY'
  | 'SECURITY'
  | 'AUTH';

export type PositionSizingMethod =
  | 'FIXED_QUANTITY'
  | 'FIXED_QTY'
  | 'FIXED_CAPITAL'
  | 'FIXED_AMOUNT'
  | 'PERCENT_CAPITAL'
  | 'PERCENT_RISK';

export interface StructuredLog {
  id: string;
  timestamp: string;
  level: LogLevel;
  category: LogCategory | string;
  message: string;
  details?: any;
  metadata?: any;
  traceId?: string;
}

export interface Signal {
  signalId: string;
  symbol: string;
  exchange: 'NSE' | 'BSE' | 'NFO' | 'MCX' | string;
  action: SignalAction;
  entry: number;
  stopLoss?: number;
  target?: number;
  quantity?: number;
  strategy: string;
  timeframe: string;
  timestamp: string;
  requestId: string;
  signature?: string;
  rawPayload?: any;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXECUTED';
  rejectionReason?: string;
}

export interface TradingViewWebhookPayload {
  signalId?: string;
  symbol: string;
  exchange?: string;
  action: 'BUY' | 'SELL' | 'EXIT' | 'NO_ACTION' | string;
  entry: number;
  stopLoss?: number;
  target?: number;
  quantity?: number;
  strategy?: string;
  timeframe?: string;
  timestamp?: string;
  passkey?: string;
}

export interface Order {
  orderId: string;
  clientOrderId: string;
  brokerOrderId?: string;
  signalId?: string;
  symbol: string;
  exchange: string;
  side: OrderSide;
  orderType: OrderType;
  productType: ProductType;
  quantity: number;
  filledQuantity: number;
  price: number;
  triggerPrice?: number;
  averageFillPrice?: number;
  status: OrderStatus;
  tradingMode: TradingMode;
  strategyName: string;
  createdAt: string;
  updatedAt: string;
  statusMessage?: string;
  rejectionReason?: string;
  stopLoss?: number;
  target?: number;
  charges?: number;
  executionHistory: OrderStatusTransition[];
}

export interface OrderStatusTransition {
  fromStatus: OrderStatus | 'NONE';
  toStatus: OrderStatus;
  timestamp: string;
  message?: string;
}

export interface Position {
  positionId: string;
  symbol: string;
  exchange: string;
  side: PositionSide;
  quantity: number;
  averageEntryPrice: number;
  currentPrice: number;
  stopLoss?: number;
  target?: number;
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
  realizedPnL: number;
  entryTime: string;
  lastUpdated: string;
  tradingMode: TradingMode;
  strategyName: string;
  tradeId: string;
  productType: ProductType;
}

export interface TradeJournalEntry {
  tradeId: string;
  date: string;
  symbol: string;
  exchange: string;
  strategy: string;
  direction: 'LONG' | 'SHORT';
  entryPrice: number;
  exitPrice: number;
  stopLoss: number;
  target: number;
  quantity: number;
  grossPnL: number;
  charges: number;
  netPnL: number;
  rMultiple: number;
  durationMinutes: number;
  entryTime: string;
  exitTime: string;
  status: 'WIN' | 'LOSS' | 'BREAKEVEN';
  reasonForEntry: string;
  reasonForExit: string;
  tradingMode: TradingMode;
  tags?: string[];
  notes?: string;
}

export interface RiskConfig {
  totalTradingCapital: number;
  maxCapitalPerTrade: number;
  maxRiskPerTradePercent: number;
  maxRiskPerTradeAmount: number;
  maxDailyLoss: number;
  maxDailyTrades: number;
  maxOpenPositions: number;
  maxPositionSizeUnits: number;
  maxSimultaneousExposure: number;
  minRiskRewardRatio: number;
  tradingSessionStart: string; // "09:15"
  tradingSessionEnd: string;   // "15:15"
  maxConsecutiveLosses: number;
  positionSizingMethod: 'FIXED_QTY' | 'FIXED_CAPITAL' | 'PERCENT_CAPITAL' | 'PERCENT_RISK';
  fixedQuantity: number;
  fixedCapitalAmount: number;
  percentCapital: number;
  enforceSessionHours: boolean;
}

export interface SystemSettings {
  tradingMode: TradingMode;
  isAlgoRunning: boolean;
  isKillSwitchActive: boolean;
  killSwitchActivatedAt?: string;
  killSwitchReason?: string;
  killSwitchClosePositionsOnTrigger: boolean;
  killSwitchCancelPendingOrdersOnTrigger: boolean;
  defaultOrderType: OrderType;
  defaultProductType: ProductType;
  webhookSecret: string;
  enableWebhookAuth: boolean;
  maxWebhookAgeSeconds: number;
  dhanClientId: string;
  dhanAccessToken: string;
  dhanBaseUrl: string;
  liveTradingConfirmed: boolean;
  liveTradingConfirmedAt?: string;
}

export interface DailyStats {
  date: string;
  todayPnL: number;
  tradesCount: number;
  winningTrades: number;
  losingTrades: number;
  consecutiveLosses: number;
  isDailyLossLimitBreached: boolean;
  isMaxTradesLimitReached: boolean;
  isConsecutiveLossLimitReached: boolean;
  capitalDeployed: number;
}

export interface DhanAccountFunds {
  availableBalance: number;
  utilizedMargin: number;
  collateralAmount: number;
  withdrawableAmount: number;
  marginUtilizationPercent?: number;
  isMock: boolean;
  lastUpdated: string;
}

export type BrokerFunds = DhanAccountFunds;

export interface SystemLog {
  id: string;
  timestamp: string;
  level: LogLevel;
  category: LogCategory;
  message: string;
  details?: any;
  traceId?: string;
}

export interface StrategyDefinition {
  id: string;
  name: string;
  description: string;
  timeframe: string;
  defaultTimeframe?: string;
  symbols: string[];
  isEnabled: boolean;
  type: 'BUILTIN' | 'WEBHOOK_DRIVEN' | 'CUSTOM';
  parameters: Record<string, number | string | boolean>;
  performance?: {
    totalTrades: number;
    winRate: number;
    totalPnL: number;
    profitFactor: number;
  };
}

export interface AnalyticsSummary {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakevenTrades: number;
  winRate: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  expectancy: number;
  averageR: number;
  totalGrossPnL: number;
  totalCharges: number;
  totalNetPnL: number;
  currentStreak: number;
  bestTrade: number;
  worstTrade: number;
  dailyPnLHistory: { date: string; pnl: number; cumulativePnL: number; trades: number }[];
  strategyPerformance: { strategy: string; trades: number; winRate: number; pnl: number; profitFactor: number }[];
  symbolPerformance: { symbol: string; trades: number; winRate: number; pnl: number }[];
}

export interface BacktestResult {
  strategyName: string;
  symbol: string;
  timeframe: string;
  periodStart: string;
  periodEnd: string;
  initialCapital: number;
  finalCapital: number;
  totalReturnPercent: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  profitFactor: number;
  maxDrawdownPercent: number;
  sharpeRatio: number;
  trades: TradeJournalEntry[];
  equityCurve: { time: string; equity: number; drawdown: number }[];
}

export interface RiskCheckResult {
  passed: boolean;
  rejectionCode?: string;
  rejectionReason?: string;
  calculatedQuantity: number;
  riskAmount: number;
  capitalRequired: number;
  riskRewardRatio: number;
  details: Record<string, any>;
}
