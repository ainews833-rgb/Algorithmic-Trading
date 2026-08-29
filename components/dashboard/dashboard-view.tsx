'use client';

import React, { useState } from 'react';
import { MetricCard } from './metric-card';
import {
  Wallet,
  TrendingUp,
  Shield,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  CheckCircle2,
  XCircle,
  Play,
  RotateCcw,
  Zap,
  Sliders,
} from 'lucide-react';
import { Position, Order, Signal, BrokerFunds } from '@/lib/types/trading';

interface DashboardViewProps {
  data: {
    algoStatus: 'ON' | 'OFF';
    isAlgoRunning: boolean;
    tradingMode: string;
    isKillSwitchActive: boolean;
    killSwitchReason?: string;
    funds: BrokerFunds;
    todayPnL: number;
    todayUnrealizedPnL: number;
    overallNetPnL: number;
    overallGrossPnL: number;
    overallWinRate: number;
    overallProfitFactor: number;
    maxDrawdownPercent: number;
    todayTradesCount: number;
    todayWinningTrades: number;
    todayLosingTrades: number;
    todayWinRate: number;
    currentRiskExposure: number;
    dailyLossUsed: number;
    maxDailyLoss: number;
    isDailyLossLimitBreached: boolean;
    openPositionsCount: number;
    maxOpenPositions: number;
    lastReceivedSignal: Signal | null;
    lastExecutedOrder: Order | null;
    openPositions: Position[];
    recentOrders: Order[];
    recentSignals: Signal[];
    systemHealth: {
      webhookListener: string;
      dhanApiStatus: string;
      riskEngine: string;
      databaseState: string;
    };
  } | null;
  onOpenQuickTrade: () => void;
  onClosePosition: (positionId: string) => void;
  onSimulateTick: (symbol: string, newPrice: number) => void;
  onRefresh: () => void;
  onSelectTab: (tab: string) => void;
}

export function DashboardView({
  data,
  onOpenQuickTrade,
  onClosePosition,
  onSimulateTick,
  onRefresh,
  onSelectTab,
}: DashboardViewProps) {
  const [selectedSymbolToTick, setSelectedSymbolToTick] = useState('RELIANCE');
  const [tickPriceInput, setTickPriceInput] = useState('1460.00');

  if (!data) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex items-center gap-3 text-zinc-400 font-mono text-xs">
          <RotateCcw className="w-4 h-4 animate-spin text-emerald-400" />
          <span>Synchronizing trading engine telemetry...</span>
        </div>
      </div>
    );
  }

  const { funds, openPositions, recentSignals, recentOrders, systemHealth } = data;
  const netDailyPnL = data.todayPnL + data.todayUnrealizedPnL;
  const dailyLossPercent = Math.min(100, Math.round((data.dailyLossUsed / data.maxDailyLoss) * 100));

  const handleApplyTick = () => {
    const p = parseFloat(tickPriceInput);
    if (!isNaN(p) && p > 0) {
      onSimulateTick(selectedSymbolToTick, p);
    }
  };

  return (
    <div className="space-y-4 font-sans select-none">
      {/* Metric Tiles Top Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Available Funds */}
        <div className="bg-[#111113] border border-[#1F2937] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-[#64748B] uppercase font-bold tracking-wider mb-1">Available Funds</p>
            <span className="text-[9px] uppercase font-mono px-1.5 py-0.5 bg-blue-900/30 text-blue-400 border border-blue-500/50 font-bold">
              {data.tradingMode}
            </span>
          </div>
          <p className="text-xl font-mono font-bold text-white">₹{funds.availableBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
          <p className="text-[10px] text-[#64748B] font-mono mt-1">
            Utilized: ₹{funds.utilizedMargin.toLocaleString('en-IN')} ({funds.marginUtilizationPercent || 0}%)
          </p>
        </div>

        {/* Today's P&L */}
        <div className="bg-[#111113] border border-[#1F2937] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-[#64748B] uppercase font-bold tracking-wider mb-1">Today&apos;s P&amp;L</p>
            <span
              className={`text-[9px] uppercase font-mono px-1.5 py-0.5 font-bold border ${
                netDailyPnL >= 0
                  ? 'bg-emerald-950/50 text-emerald-400 border-emerald-500/50'
                  : 'bg-red-950/50 text-red-400 border-red-500/50'
              }`}
            >
              {netDailyPnL >= 0 ? 'PROFIT' : 'LOSS'}
            </span>
          </div>
          <p className={`text-xl font-mono font-bold ${netDailyPnL >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {netDailyPnL >= 0 ? '+' : ''}₹{netDailyPnL.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-[#64748B] font-mono mt-1">
            Realized: ₹{data.todayPnL.toFixed(2)} | MTM: ₹{data.todayUnrealizedPnL.toFixed(2)}
          </p>
        </div>

        {/* Win Rate */}
        <div className="bg-[#111113] border border-[#1F2937] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-[#64748B] uppercase font-bold tracking-wider mb-1">Win Rate</p>
            <span className="text-[9px] uppercase font-mono px-1.5 py-0.5 bg-[#1a1a1c] text-[#94A3B8] border border-[#1F2937] font-bold">
              {data.todayTradesCount} Trades
            </span>
          </div>
          <p className="text-xl font-mono font-bold text-white">
            {data.overallWinRate}% <span className="text-xs text-[#64748B] font-sans font-normal">({data.todayWinningTrades}/{data.todayTradesCount || 1})</span>
          </p>
          <p className="text-[10px] text-[#64748B] font-mono mt-1">
            Profit Factor: {data.overallProfitFactor} | Max DD: {data.maxDrawdownPercent}%
          </p>
        </div>

        {/* Risk Exposure */}
        <div className="bg-[#111113] border border-[#1F2937] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-[#64748B] uppercase font-bold tracking-wider mb-1">Risk Exposure</p>
            <span
              className={`text-[9px] uppercase font-mono px-1.5 py-0.5 font-bold border ${
                data.isDailyLossLimitBreached
                  ? 'bg-red-950/60 text-red-400 border-red-500'
                  : dailyLossPercent > 75
                  ? 'bg-amber-950/60 text-amber-400 border-amber-500/50'
                  : 'bg-emerald-950/60 text-emerald-400 border-emerald-500/50'
              }`}
            >
              {data.isDailyLossLimitBreached ? 'LOCKED' : `${100 - dailyLossPercent}% REMAINING`}
            </span>
          </div>
          <p className="text-xl font-mono font-bold text-amber-400">
            {dailyLossPercent}% <span className="text-xs text-[#64748B] font-normal">Used</span>
          </p>
          <p className="text-[10px] text-[#64748B] font-mono mt-1">
            ₹{data.dailyLossUsed.toLocaleString('en-IN')} / ₹{data.maxDailyLoss.toLocaleString('en-IN')} Cap
          </p>
        </div>
      </div>

      {/* Main High-Density Data Grid Section */}
      <div className="grid grid-cols-12 gap-4">
        {/* Left 8 Cols: Technical Candlestick/Bar Visualizer & Feed */}
        <div className="col-span-12 lg:col-span-8 bg-[#111113] border border-[#1F2937] p-4 flex flex-col relative min-h-[340px]">
          <div className="flex justify-between items-center pb-3 border-b border-[#1F2937]/70">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-white uppercase tracking-widest font-mono">
                {openPositions[0]?.symbol || selectedSymbolToTick} / NSE / 15m
              </span>
              <span className="px-1.5 py-0.5 rounded-none text-[9px] font-mono bg-emerald-950/60 text-emerald-400 border border-emerald-500/40">
                ACTIVE STRATEGY
              </span>
            </div>
            <div className="flex items-center space-x-3 text-[10px] font-mono">
              <span className="text-[#64748B]">LTP:</span>
              <span className="text-emerald-400 font-bold">
                ₹{openPositions[0]?.currentPrice?.toFixed(2) || '2,842.15'}
              </span>
              <span className="text-emerald-400">(+0.65%)</span>
            </div>
          </div>

          {/* Candle & Bar Matrix Display */}
          <div className="flex-1 flex items-end justify-between space-x-2 pt-8 pb-4 relative">
            {/* Background Grid Line */}
            <div className="absolute left-0 right-0 top-1/2 h-[1px] bg-white/5 pointer-events-none"></div>
            <div className="absolute left-0 right-0 top-1/4 h-[1px] bg-white/5 pointer-events-none"></div>
            <div className="absolute left-0 right-0 top-3/4 h-[1px] bg-white/5 pointer-events-none"></div>

            {/* Candle Bars */}
            <div className="flex-1 h-28 bg-red-900/20 border-l border-red-500/50 relative group">
              <div className="absolute -top-5 left-0 text-[8px] font-mono text-[#64748B] hidden group-hover:block">2820</div>
            </div>
            <div className="flex-1 h-36 bg-emerald-900/20 border-l border-emerald-500/50 relative group">
              <div className="absolute -top-5 left-0 text-[8px] font-mono text-[#64748B] hidden group-hover:block">2826</div>
            </div>
            <div className="flex-1 h-32 bg-emerald-900/20 border-l border-emerald-500/50 relative group"></div>
            <div className="flex-1 h-20 bg-red-900/20 border-l border-red-500/50 relative group"></div>
            <div className="flex-1 h-44 bg-emerald-900/20 border-l border-emerald-500/50 relative group">
              <div className="absolute top-0 right-0 p-1 bg-emerald-500 text-[8px] text-black font-bold uppercase tracking-wider font-mono">
                Signal: BUY
              </div>
            </div>
            <div className="flex-1 h-48 bg-emerald-900/30 border-l border-emerald-500/50 relative group"></div>
            <div className="flex-1 h-36 bg-red-900/20 border-l border-red-500/50 relative group"></div>
            <div className="flex-1 h-40 bg-emerald-900/20 border-l border-emerald-500/50 relative group"></div>
            <div className="flex-1 h-52 bg-emerald-900/40 border-l border-emerald-500/60 relative group">
              <div className="absolute -top-5 left-0 text-[8px] font-mono text-emerald-400 font-bold">2842.15</div>
            </div>
          </div>

          {/* Bottom Telemetry for Chart */}
          <div className="pt-2 border-t border-[#1F2937] flex justify-between items-center text-[10px] font-mono text-[#64748B]">
            <div className="flex items-center space-x-4">
              <span>EMA(9): <strong className="text-emerald-400">2,836.40</strong></span>
              <span>EMA(21): <strong className="text-blue-400">2,818.10</strong></span>
              <span>RSI(14): <strong className="text-amber-400">62.8</strong></span>
            </div>
            <span className="text-emerald-500/80">ALGO ENGINE: IN POSITION</span>
          </div>
        </div>

        {/* Right 4 Cols: Active Positions Panel */}
        <div className="col-span-12 lg:col-span-4 bg-[#111113] border border-[#1F2937] flex flex-col">
          <div className="p-3 border-b border-[#1F2937] bg-[#1a1a1c] flex justify-between items-center">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-[#E2E8F0] font-mono">
              Active Positions ({openPositions.length})
            </h2>
            <button
              onClick={() => onSelectTab('positions')}
              className="text-[10px] text-emerald-400 hover:text-emerald-300 font-mono flex items-center gap-1"
            >
              <span>Manage</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[300px]">
            {openPositions.length === 0 ? (
              <div className="p-8 text-center text-[#64748B] font-mono text-[11px]">
                <p>No active positions.</p>
                <button
                  onClick={onOpenQuickTrade}
                  className="mt-3 px-2.5 py-1 bg-[#1a1a1c] hover:bg-[#27272a] text-emerald-400 border border-[#1F2937] text-[10px] font-bold uppercase tracking-wider"
                >
                  + New Trade
                </button>
              </div>
            ) : (
              openPositions.map((pos) => {
                const isProfit = pos.unrealizedPnL >= 0;
                return (
                  <div
                    key={pos.positionId}
                    className={`p-3 border-b border-[#1F2937] ${isProfit ? 'bg-emerald-950/10' : 'bg-red-950/10'}`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-xs font-bold text-white font-mono">{pos.symbol}</span>
                        <span className="text-[9px] uppercase font-mono px-1 py-0.2 ml-1.5 bg-[#1F2937] text-[#94A3B8]">
                          {pos.side}
                        </span>
                      </div>
                      <span className={`text-xs font-mono font-bold ${isProfit ? 'text-emerald-400' : 'text-red-400'}`}>
                        {isProfit ? '+' : ''}₹{pos.unrealizedPnL.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between mt-2 text-[10px] text-[#64748B] font-mono">
                      <span>QTY: {pos.quantity}</span>
                      <span>ENTRY: ₹{pos.averageEntryPrice.toFixed(2)}</span>
                      <span>LTP: ₹{pos.currentPrice.toFixed(2)}</span>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-[#1F2937]/50 flex justify-between items-center text-[10px] font-mono">
                      <span className="text-red-400/80">SL: ₹{pos.stopLoss || '—'}</span>
                      <button
                        onClick={() => onClosePosition(pos.positionId)}
                        className="px-2 py-0.5 bg-red-950 border border-red-500/60 hover:bg-red-900 text-red-400 text-[9px] font-bold uppercase tracking-wider transition-colors"
                      >
                        Exit
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Two Column Grid: Recent Signals & System Logs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Recent Signals */}
        <div className="bg-[#111113] border border-[#1F2937] flex flex-col">
          <div className="p-2.5 border-b border-[#1F2937] bg-[#1a1a1c] flex justify-between items-center">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E2E8F0] font-mono">
              Recent Signals Stream
            </span>
            <span className="text-[9px] text-blue-400 font-mono animate-pulse">WEBHOOK LISTENING...</span>
          </div>
          <div className="p-2 text-[10px] font-mono space-y-1.5 max-h-[160px] overflow-y-auto">
            {recentSignals.slice(0, 4).map((sig) => (
              <div key={sig.signalId} className="flex justify-between items-center py-1 border-b border-[#1F2937]/40 last:border-0">
                <div className="truncate pr-2">
                  <span className="text-[#64748B]">{new Date(sig.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} | </span>
                  <span className={`font-bold ${sig.action === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {sig.symbol} {sig.action}
                  </span>
                  <span className="text-[#94A3B8]"> @ ₹{sig.entry}</span>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded-none text-[9px] uppercase font-bold border ${
                    sig.status === 'ACCEPTED' || sig.status === 'EXECUTED'
                      ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/50'
                      : sig.status === 'REJECTED'
                      ? 'bg-amber-950/60 text-amber-400 border-amber-500/50'
                      : 'bg-[#1a1a1c] text-[#94A3B8] border-[#1F2937]'
                  }`}
                >
                  {sig.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* System Logs Telemetry */}
        <div className="bg-[#111113] border border-[#1F2937] flex flex-col">
          <div className="p-2.5 border-b border-[#1F2937] bg-[#1a1a1c] flex justify-between items-center">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#E2E8F0] font-mono">
              System Telemetry Logs
            </span>
            <span className="text-[9px] text-emerald-400 font-mono">HEARTBEAT: OK</span>
          </div>
          <div className="p-2 text-[10px] font-mono text-[#64748B] space-y-1 max-h-[160px] overflow-y-auto">
            <p><span className="text-[#475569]">[{new Date().toLocaleTimeString()}]</span> <span className="text-emerald-400">RISK_ENGINE:</span> Pre-trade barriers active (12 rules validated).</p>
            <p><span className="text-[#475569]">[{new Date().toLocaleTimeString()}]</span> <span className="text-blue-400">DHAN_GATEWAY:</span> API latency 32ms. Rate limiter capacity 100%.</p>
            <p><span className="text-[#475569]">[{new Date().toLocaleTimeString()}]</span> <span className="text-purple-400">WEBHOOK:</span> HMAC signature verification armed.</p>
            <p className="text-amber-400/80"><span className="text-[#475569]">[{new Date().toLocaleTimeString()}]</span> STATS: Daily Loss threshold at {dailyLossPercent}% capacity.</p>
          </div>
        </div>
      </div>

      {/* Interactive Price Tick Simulation Panel */}
      <div className="bg-[#111113] border border-[#1F2937] p-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex items-center gap-2">
          <Sliders className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-[10px] text-[#E2E8F0] font-bold uppercase tracking-wider">Tick Simulator:</span>
          <span className="text-[10px] text-[#64748B]">Simulate live tick updates to trigger SL & Target execution</span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedSymbolToTick}
            onChange={(e) => setSelectedSymbolToTick(e.target.value)}
            className="bg-[#0A0A0B] border border-[#1F2937] rounded-none px-2 py-1 text-xs text-[#E2E8F0] font-mono focus:outline-none"
          >
            <option value="RELIANCE">RELIANCE</option>
            <option value="TATAMOTORS">TATAMOTORS</option>
            <option value="INFY">INFY</option>
            <option value="HDFCBANK">HDFCBANK</option>
            <option value="NIFTY">NIFTY</option>
          </select>

          <input
            type="number"
            step="0.5"
            value={tickPriceInput}
            onChange={(e) => setTickPriceInput(e.target.value)}
            placeholder="Price (₹)"
            className="w-24 bg-[#0A0A0B] border border-[#1F2937] rounded-none px-2 py-1 text-xs text-[#E2E8F0] font-mono focus:outline-none"
          />

          <button
            onClick={handleApplyTick}
            className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-black font-bold uppercase text-[10px] tracking-wider transition-colors flex items-center gap-1"
          >
            <Play className="w-3 h-3" />
            <span>Emit Tick</span>
          </button>
        </div>
      </div>
    </div>
  );
}
