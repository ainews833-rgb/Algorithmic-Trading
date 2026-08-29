'use client';

import React, { useState } from 'react';
import { StrategyDefinition, BacktestResult } from '@/lib/types/trading';
import { Cpu, Play, CheckCircle2, XCircle, TrendingUp, Sliders, BarChart2, Activity } from 'lucide-react';

interface StrategiesViewProps {
  strategies: StrategyDefinition[];
  onToggleStrategy: (strategyId: string, isEnabled: boolean) => Promise<void>;
  onRunBacktest: (strategyId: string, symbol: string, initialCapital?: number) => Promise<BacktestResult>;
}

export function StrategiesView({ strategies, onToggleStrategy, onRunBacktest }: StrategiesViewProps) {
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>('strat_ema_breakout');
  const [backtestSymbol, setBacktestSymbol] = useState<string>('RELIANCE');
  const [backtestCapital, setBacktestCapital] = useState<string>('500000');
  const [isBacktesting, setIsBacktesting] = useState(false);
  const [backtestResult, setBacktestResult] = useState<BacktestResult | null>(null);

  const handleStartBacktest = async (strategyId: string) => {
    setIsBacktesting(true);
    try {
      const res = await onRunBacktest(strategyId, backtestSymbol, parseFloat(backtestCapital));
      setBacktestResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsBacktesting(false);
    }
  };

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Header Banner */}
      <div className="bg-[#111113] border border-[#1F2937] p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <span>Pluggable Quantitative Strategy Engine</span>
          </h2>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Modular algorithmic rule sets supporting live execution, paper testing, and backtesting
          </p>
        </div>
      </div>

      {/* Strategies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {strategies.map((strat) => (
          <div
            key={strat.id}
            className="bg-[#111113] border border-[#1F2937] p-4 flex flex-col justify-between space-y-3 hover:border-[#374151] transition-colors"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">{strat.name}</h3>
                <button
                  onClick={() => onToggleStrategy(strat.id, !strat.isEnabled)}
                  className={`px-2 py-0.5 text-[9px] font-mono font-bold uppercase transition-colors border ${
                    strat.isEnabled
                      ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/50'
                      : 'bg-[#1a1a1c] text-[#64748B] border-[#1F2937]'
                  }`}
                >
                  {strat.isEnabled ? 'ENABLED' : 'DISABLED'}
                </button>
              </div>
              <p className="text-[11px] text-[#94A3B8] font-sans leading-relaxed">{strat.description}</p>
            </div>

            <div className="pt-2 border-t border-[#1F2937] flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <div className="text-[#64748B]">
                Default: <span className="text-white font-bold">{strat.defaultTimeframe}</span>
              </div>
              <button
                onClick={() => {
                  setSelectedStrategyId(strat.id);
                  handleStartBacktest(strat.id);
                }}
                disabled={isBacktesting}
                className="px-2.5 py-1 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] hover:text-white border border-[#1F2937] text-[10px] font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5"
              >
                <Play className="w-3 h-3 text-emerald-400" />
                <span>Run Historical Backtest</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Backtest Workspace Panel */}
      <div className="bg-[#111113] border border-[#1F2937] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#1F2937]">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Historical Strategy Simulation Lab</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={backtestSymbol}
              onChange={(e) => setBacktestSymbol(e.target.value)}
              className="bg-[#0A0A0B] border border-[#1F2937] px-2 py-1 text-xs text-white focus:outline-none"
            >
              <option value="RELIANCE">RELIANCE</option>
              <option value="TATAMOTORS">TATAMOTORS</option>
              <option value="INFY">INFY</option>
              <option value="HDFCBANK">HDFCBANK</option>
              <option value="NIFTY">NIFTY</option>
            </select>

            <input
              type="number"
              value={backtestCapital}
              onChange={(e) => setBacktestCapital(e.target.value)}
              placeholder="Initial Capital"
              className="w-28 bg-[#0A0A0B] border border-[#1F2937] px-2 py-1 text-xs text-white focus:outline-none"
            />

            <button
              onClick={() => handleStartBacktest(selectedStrategyId)}
              disabled={isBacktesting}
              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-black font-bold uppercase text-[10px] tracking-wider transition-colors flex items-center gap-1"
            >
              <Play className="w-3 h-3" />
              <span>{isBacktesting ? 'Simulating...' : 'Execute Backtest'}</span>
            </button>
          </div>
        </div>

        {backtestResult && (
          <div className="space-y-3">
            {/* Backtest Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
              <div className="bg-[#0A0A0B] p-2.5 border border-[#1F2937]">
                <div className="text-[10px] text-[#64748B] uppercase font-bold">Total Return</div>
                <div
                  className={`text-base font-bold mt-0.5 ${
                    backtestResult.totalReturnPercent >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {backtestResult.totalReturnPercent >= 0 ? '+' : ''}
                  {backtestResult.totalReturnPercent}%
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">
                  ₹{backtestResult.finalCapital.toLocaleString()}
                </div>
              </div>

              <div className="bg-[#0A0A0B] p-2.5 border border-[#1F2937]">
                <div className="text-[10px] text-[#64748B] uppercase font-bold">Win Rate</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {backtestResult.winRate}%
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">
                  {backtestResult.winningTrades}W / {backtestResult.losingTrades}L
                </div>
              </div>

              <div className="bg-[#0A0A0B] p-2.5 border border-[#1F2937]">
                <div className="text-[10px] text-[#64748B] uppercase font-bold">Profit Factor</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {backtestResult.profitFactor}
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">
                  Sharpe: {backtestResult.sharpeRatio}
                </div>
              </div>

              <div className="bg-[#0A0A0B] p-2.5 border border-[#1F2937]">
                <div className="text-[10px] text-[#64748B] uppercase font-bold">Max Drawdown</div>
                <div className="text-base font-bold text-red-400 mt-0.5">
                  {backtestResult.maxDrawdownPercent}%
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">
                  {backtestResult.totalTrades} Total Trades
                </div>
              </div>
            </div>

            {/* Backtest Equity Visualizer */}
            <div className="bg-[#0A0A0B] p-3 border border-[#1F2937]">
              <div className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider mb-2">
                Simulated Equity Growth Curve ({backtestResult.symbol} • {backtestResult.strategyName})
              </div>
              <div className="h-28 flex items-end gap-1 overflow-x-auto pb-1">
                {backtestResult.equityCurve.slice(-50).map((pt, i) => {
                  const min = backtestResult.initialCapital * 0.95;
                  const max = Math.max(...backtestResult.equityCurve.map((e) => e.equity), backtestResult.initialCapital * 1.05);
                  const range = max - min || 1;
                  const heightPercent = Math.max(10, Math.min(100, ((pt.equity - min) / range) * 100));

                  return (
                    <div
                      key={i}
                      className="flex-1 min-w-[5px] bg-emerald-500/80 hover:bg-emerald-400 transition-all group relative"
                      style={{ height: `${heightPercent}%` }}
                    >
                      <div className="hidden group-hover:block absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 bg-[#1a1a1c] text-[9px] font-mono text-white px-1.5 py-0.5 whitespace-nowrap z-20 border border-[#1F2937]">
                        ₹{pt.equity.toLocaleString()} (DD: {pt.drawdown}%)
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
