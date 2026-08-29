'use client';

import React, { useState } from 'react';
import { Signal, SignalAction } from '@/lib/types/trading';
import { Radio, Zap, Check, AlertCircle, Copy, Code } from 'lucide-react';

interface SignalsViewProps {
  signals: Signal[];
  onSendTestSignal: (data: {
    symbol: string;
    exchange: string;
    action: SignalAction;
    entry: number;
    stopLoss?: number;
    target?: number;
    quantity?: number;
    strategy?: string;
    timeframe?: string;
  }) => Promise<{ success: boolean; signal?: Signal; rejectionReason?: string }>;
}

export function SignalsView({ signals, onSendTestSignal }: SignalsViewProps) {
  const [isTesterOpen, setIsTesterOpen] = useState(false);
  const [testSymbol, setTestSymbol] = useState('TATAMOTORS');
  const [testAction, setTestAction] = useState<SignalAction>('BUY');
  const [testEntry, setTestEntry] = useState('715.00');
  const [testSL, setTestSL] = useState('705.00');
  const [testTarget, setTestTarget] = useState('735.00');
  const [testQty, setTestQty] = useState('10');
  const [testStrategy, setTestStrategy] = useState('EMA 9/21 Dynamic Cross');
  const [testTimeframe, setTestTimeframe] = useState('5m');
  const [isSending, setIsSending] = useState(false);
  const [resultFeedback, setResultFeedback] = useState<{ success: boolean; msg: string } | null>(null);

  const handleDispatchSignal = async () => {
    setIsSending(true);
    setResultFeedback(null);
    try {
      const res = await onSendTestSignal({
        symbol: testSymbol,
        exchange: 'NSE',
        action: testAction,
        entry: parseFloat(testEntry),
        stopLoss: testSL ? parseFloat(testSL) : undefined,
        target: testTarget ? parseFloat(testTarget) : undefined,
        quantity: testQty ? parseInt(testQty) : undefined,
        strategy: testStrategy,
        timeframe: testTimeframe,
      });

      if (res.success) {
        setResultFeedback({
          success: true,
          msg: `Signal accepted & routed to execution engine! Signal ID: ${res.signal?.signalId}`,
        });
      } else {
        setResultFeedback({
          success: false,
          msg: `Signal processed but rejected by Risk Engine: ${res.rejectionReason}`,
        });
      }
    } catch (err: any) {
      setResultFeedback({ success: false, msg: `Signal dispatch error: ${err.message}` });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111113] border border-[#1F2937] p-3.5">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-400" />
            <span>Strategy Signal Ingestion Feed</span>
          </h2>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Audit log of all TradingView webhooks and algorithmic strategy alerts
          </p>
        </div>

        <button
          onClick={() => setIsTesterOpen(true)}
          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-black font-bold uppercase text-[10px] tracking-wider flex items-center gap-1.5 transition-colors"
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Simulate TradingView Alert</span>
        </button>
      </div>

      {/* Signals Table */}
      <div className="bg-[#111113] border border-[#1F2937] overflow-hidden">
        {signals.length === 0 ? (
          <div className="p-10 text-center text-[#64748B] text-xs">
            No signals received yet. Use the simulator above or configure TradingView webhooks.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#1a1a1c] border-b border-[#1F2937] text-[#64748B] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3 font-bold">Timestamp</th>
                  <th className="p-3 font-bold">Signal ID</th>
                  <th className="p-3 font-bold">Strategy</th>
                  <th className="p-3 font-bold">Action</th>
                  <th className="p-3 font-bold">Symbol</th>
                  <th className="p-3 font-bold">Price</th>
                  <th className="p-3 font-bold">Stop Loss</th>
                  <th className="p-3 font-bold">Target</th>
                  <th className="p-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70 text-xs">
                {signals.map((sig) => (
                  <tr key={sig.signalId} className="hover:bg-[#1a1a1c]/60 transition-colors">
                    <td className="p-3 text-[#64748B] text-[10px]">
                      {new Date(sig.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="p-3 text-[#94A3B8] font-bold">{sig.signalId}</td>
                    <td className="p-3 text-white">
                      <div>{sig.strategy}</div>
                      <div className="text-[10px] text-[#64748B]">{sig.timeframe}</div>
                    </td>
                    <td className="p-3">
                      <span
                        className={`font-bold px-1.5 py-0.5 text-[9px] uppercase border ${
                          sig.action === 'BUY'
                            ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/50'
                            : sig.action === 'SELL'
                            ? 'bg-red-950/60 text-red-400 border-red-500/50'
                            : 'bg-[#1a1a1c] text-[#94A3B8] border-[#1F2937]'
                        }`}
                      >
                        {sig.action}
                      </span>
                    </td>
                    <td className="p-3 font-bold text-white">{sig.symbol}</td>
                    <td className="p-3 text-white font-bold">₹{sig.entry}</td>
                    <td className="p-3 text-red-400/90 font-bold">{sig.stopLoss ? `₹${sig.stopLoss}` : '—'}</td>
                    <td className="p-3 text-emerald-400/90 font-bold">{sig.target ? `₹${sig.target}` : '—'}</td>
                    <td className="p-3">
                      <span
                        className={`px-1.5 py-0.5 text-[9px] uppercase font-bold border ${
                          sig.status === 'ACCEPTED' || sig.status === 'EXECUTED'
                            ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/50'
                            : sig.status === 'REJECTED'
                            ? 'bg-red-950/60 text-red-400 border-red-500/50'
                            : 'bg-[#1a1a1c] text-[#94A3B8] border-[#1F2937]'
                        }`}
                      >
                        {sig.status}
                      </span>
                      {sig.rejectionReason && (
                        <div className="text-[10px] text-red-400 mt-0.5 max-w-[220px] truncate" title={sig.rejectionReason}>
                          {sig.rejectionReason}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Simulator Modal */}
      {isTesterOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#111113] border border-[#1F2937] max-w-lg w-full p-4 space-y-3 font-mono">
            <div className="flex items-center justify-between pb-2 border-b border-[#1F2937]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
                <Code className="w-3.5 h-3.5 text-emerald-400" />
                <span>TradingView Alert Webhook Simulator</span>
              </h3>
              <button onClick={() => setIsTesterOpen(false)} className="text-[#64748B] hover:text-white">
                ✕
              </button>
            </div>

            {resultFeedback && (
              <div
                className={`p-2.5 text-[11px] font-mono border ${
                  resultFeedback.success
                    ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                    : 'bg-red-950/70 border-red-500/60 text-red-300'
                }`}
              >
                {resultFeedback.msg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Symbol</label>
                <input
                  type="text"
                  value={testSymbol}
                  onChange={(e) => setTestSymbol(e.target.value.toUpperCase())}
                  className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Action</label>
                <select
                  value={testAction}
                  onChange={(e) => setTestAction(e.target.value as SignalAction)}
                  className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                >
                  <option value="BUY">BUY</option>
                  <option value="SELL">SELL</option>
                  <option value="EXIT">EXIT</option>
                  <option value="NO_ACTION">NO_ACTION</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Entry (₹)</label>
                <input
                  type="number"
                  step="0.1"
                  value={testEntry}
                  onChange={(e) => setTestEntry(e.target.value)}
                  className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2 py-1.5 text-xs text-white font-mono focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Stop Loss (₹)</label>
                <input
                  type="number"
                  step="0.1"
                  value={testSL}
                  onChange={(e) => setTestSL(e.target.value)}
                  className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2 py-1.5 text-xs text-white font-mono focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Target (₹)</label>
                <input
                  type="number"
                  step="0.1"
                  value={testTarget}
                  onChange={(e) => setTestTarget(e.target.value)}
                  className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2 py-1.5 text-xs text-white font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Strategy Name</label>
                <input
                  type="text"
                  value={testStrategy}
                  onChange={(e) => setTestStrategy(e.target.value)}
                  className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Timeframe</label>
                <input
                  type="text"
                  value={testTimeframe}
                  onChange={(e) => setTestTimeframe(e.target.value)}
                  className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              <button
                onClick={() => setIsTesterOpen(false)}
                className="flex-1 py-1.5 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] border border-[#1F2937] text-xs font-bold uppercase tracking-wider"
              >
                Close
              </button>
              <button
                onClick={handleDispatchSignal}
                disabled={isSending}
                className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-black text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{isSending ? 'Transmitting...' : 'Dispatch Signal'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
