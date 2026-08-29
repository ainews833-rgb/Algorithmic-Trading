'use client';

import React from 'react';
import { AnalyticsSummary } from '@/lib/types/trading';
import { MetricCard } from '../dashboard/metric-card';
import { Activity, TrendingUp, Shield, BarChart3, PieChart, Award, DollarSign } from 'lucide-react';

interface AnalyticsViewProps {
  analytics: AnalyticsSummary | null;
}

export function AnalyticsView({ analytics }: AnalyticsViewProps) {
  if (!analytics || analytics.totalTrades === 0) {
    return (
      <div className="bg-[#111113] border border-[#1F2937] p-10 text-center font-mono text-xs text-[#64748B]">
        No completed trade data available for analytics computation. Execute trades or run backtests to populate metrics.
      </div>
    );
  }

  const isNetProfit = analytics.totalNetPnL >= 0;

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Top Banner */}
      <div className="bg-[#111113] border border-[#1F2937] p-3.5 flex items-center justify-between">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-400" />
            <span>Quantitative Performance & Risk Analytics</span>
          </h2>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Statistical expectancy, risk-adjusted returns, and strategy breakdown metrics
          </p>
        </div>
      </div>

      {/* Analytics KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <MetricCard
          title="Total Net Realized P&L"
          value={`₹${analytics.totalNetPnL.toLocaleString()}`}
          subtitle={`Gross: ₹${analytics.totalGrossPnL.toLocaleString()} | Charges: ₹${analytics.totalCharges.toLocaleString()}`}
          trend={isNetProfit ? 'up' : 'down'}
          trendValue={`${isNetProfit ? '+' : ''}${analytics.totalNetPnL.toFixed(2)}`}
          badge={isNetProfit ? 'PROFITABLE' : 'DRAWDOWN'}
          badgeColor={isNetProfit ? 'emerald' : 'rose'}
          icon={<DollarSign className="w-4 h-4" />}
          highlight
        />

        <MetricCard
          title="Win Rate"
          value={`${analytics.winRate}%`}
          subtitle={`${analytics.winningTrades} Wins / ${analytics.losingTrades} Losses (${analytics.totalTrades} Total)`}
          badge={`Avg R: ${analytics.averageR}R`}
          badgeColor="zinc"
          icon={<Award className="w-4 h-4" />}
        />

        <MetricCard
          title="Profit Factor"
          value={analytics.profitFactor.toString()}
          subtitle={`Expectancy: ₹${analytics.expectancy} per trade`}
          badge={analytics.profitFactor > 1.5 ? 'STRONG' : 'MODERATE'}
          badgeColor={analytics.profitFactor > 1.5 ? 'emerald' : 'amber'}
          icon={<TrendingUp className="w-4 h-4" />}
        />

        <MetricCard
          title="Maximum Drawdown"
          value={`${analytics.maxDrawdownPercent}%`}
          subtitle={`Max Capital Dip: ₹${analytics.maxDrawdown.toLocaleString()}`}
          badge="RISK GAUGE"
          badgeColor={analytics.maxDrawdownPercent > 10 ? 'rose' : 'emerald'}
          icon={<Shield className="w-4 h-4" />}
        />
      </div>

      {/* Cumulative Equity Growth Curve */}
      <div className="bg-[#111113] border border-[#1F2937] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white">Cumulative Equity Progression</h3>
          <span className="text-[10px] text-[#64748B]">Chronological Net Realized Balance</span>
        </div>

        <div className="h-36 flex items-end gap-1 overflow-x-auto pb-1 pt-4">
          {analytics.dailyPnLHistory.map((item, idx) => {
            const min = Math.min(...analytics.dailyPnLHistory.map((d) => d.cumulativePnL), 0);
            const max = Math.max(...analytics.dailyPnLHistory.map((d) => d.cumulativePnL), 1000);
            const range = max - min || 1;
            const heightPercent = Math.max(12, Math.min(100, ((item.cumulativePnL - min) / range) * 100));
            const isPos = item.pnl >= 0;

            return (
              <div
                key={idx}
                className="flex-1 min-w-[16px] flex flex-col items-center justify-end h-full group relative"
              >
                <div
                  className={`w-full transition-all ${
                    isPos ? 'bg-emerald-500/80 hover:bg-emerald-400' : 'bg-red-500/80 hover:bg-red-400'
                  }`}
                  style={{ height: `${heightPercent}%` }}
                />
                <div className="hidden group-hover:block absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 bg-[#1a1a1c] text-[9px] font-mono text-white px-2 py-1 whitespace-nowrap z-20 border border-[#1F2937]">
                  <div className="font-bold">{item.date}</div>
                  <div>Daily: ₹{item.pnl.toLocaleString()}</div>
                  <div className="text-emerald-400">Total: ₹{item.cumulativePnL.toLocaleString()}</div>
                  <div className="text-[#64748B]">{item.trades} trades</div>
                </div>
                <span className="text-[8px] text-[#64748B] font-mono mt-1 rotate-45 truncate max-w-[24px]">
                  {item.date.split('-').slice(1).join('/')}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two Columns: Strategy Performance & Symbol Performance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Strategy Breakdown */}
        <div className="bg-[#111113] border border-[#1F2937] p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-2.5">Strategy Attribution</h3>
          <div className="space-y-2">
            {analytics.strategyPerformance.map((s, idx) => (
              <div key={idx} className="p-2.5 bg-[#0A0A0B] border border-[#1F2937] text-xs">
                <div className="flex items-center justify-between font-bold text-white mb-0.5">
                  <span>{s.strategy}</span>
                  <span className={s.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                    {s.pnl >= 0 ? '+' : ''}₹{s.pnl.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                  <span>{s.trades} Trades</span>
                  <span>Win Rate: {s.winRate}%</span>
                  <span>Profit Factor: {s.profitFactor}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Symbol Breakdown */}
        <div className="bg-[#111113] border border-[#1F2937] p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-2.5">Instrument Attribution</h3>
          <div className="space-y-2">
            {analytics.symbolPerformance.map((sym, idx) => (
              <div key={idx} className="p-2.5 bg-[#0A0A0B] border border-[#1F2937] text-xs">
                <div className="flex items-center justify-between font-bold text-white mb-0.5">
                  <span>{sym.symbol}</span>
                  <span className={sym.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                    {sym.pnl >= 0 ? '+' : ''}₹{sym.pnl.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                  <span>{sym.trades} Trades</span>
                  <span>Win Rate: {sym.winRate}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
