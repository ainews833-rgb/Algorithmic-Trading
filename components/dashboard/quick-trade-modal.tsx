'use client';

import React, { useState } from 'react';
import { X, Zap, Check, AlertCircle, ShieldCheck } from 'lucide-react';
import { OrderSide } from '@/lib/types/trading';

interface QuickTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitOrder: (data: {
    symbol: string;
    exchange: string;
    side: OrderSide;
    price: number;
    stopLoss?: number;
    target?: number;
    quantity?: number;
  }) => Promise<{ success: boolean; error?: string }>;
}

export function QuickTradeModal({ isOpen, onClose, onSubmitOrder }: QuickTradeModalProps) {
  const [symbol, setSymbol] = useState('RELIANCE');
  const [exchange, setExchange] = useState('NSE');
  const [side, setSide] = useState<OrderSide>('BUY');
  const [price, setPrice] = useState<string>('1450.00');
  const [stopLoss, setStopLoss] = useState<string>('1430.00');
  const [target, setTarget] = useState<string>('1490.00');
  const [quantity, setQuantity] = useState<string>('10');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const numPrice = Number(price) || 0;
  const numSL = Number(stopLoss) || 0;
  const numTarget = Number(target) || 0;
  const numQty = Number(quantity) || 1;

  const riskPerShare = numSL > 0 ? Math.abs(numPrice - numSL) : 0;
  const rewardPerShare = numTarget > 0 ? Math.abs(numTarget - numPrice) : 0;
  const totalRisk = riskPerShare * numQty;
  const totalReward = rewardPerShare * numQty;
  const rrRatio = riskPerShare > 0 ? Number((rewardPerShare / riskPerShare).toFixed(2)) : 0;
  const capitalExposure = numPrice * numQty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    const res = await onSubmitOrder({
      symbol,
      exchange,
      side,
      price: numPrice,
      stopLoss: numSL > 0 ? numSL : undefined,
      target: numTarget > 0 ? numTarget : undefined,
      quantity: numQty > 0 ? numQty : undefined,
    });

    setIsSubmitting(false);
    if (res.success) {
      onClose();
    } else {
      setErrorMsg(res.error || 'Order rejected by risk management');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="bg-[#111113] border border-[#1F2937] max-w-md w-full p-4 relative font-mono select-none">
        <button onClick={onClose} className="absolute top-3 right-3 text-[#64748B] hover:text-white p-1">
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#1F2937]">
          <div className="w-7 h-7 bg-amber-950/50 border border-amber-500/50 flex items-center justify-center text-amber-400">
            <Zap className="w-3.5 h-3.5" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-white">Manual Order Dispatch</h2>
            <p className="text-[10px] text-[#64748B]">Validates through pre-trade risk pipeline before routing</p>
          </div>
        </div>

        {errorMsg && (
          <div className="p-2 bg-red-950/60 border border-red-800 text-red-200 text-xs font-mono mb-3 flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Side Selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSide('BUY')}
              className={`py-1.5 text-xs font-bold uppercase border transition-all ${
                side === 'BUY'
                  ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500'
                  : 'bg-[#0A0A0B] text-[#64748B] border-[#1F2937] hover:border-[#374151]'
              }`}
            >
              BUY (LONG)
            </button>
            <button
              type="button"
              onClick={() => setSide('SELL')}
              className={`py-1.5 text-xs font-bold uppercase border transition-all ${
                side === 'SELL'
                  ? 'bg-red-950/60 text-red-400 border-red-500'
                  : 'bg-[#0A0A0B] text-[#64748B] border-[#1F2937] hover:border-[#374151]'
              }`}
            >
              SELL (SHORT / EXIT)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Symbol</label>
              <input
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Exchange</label>
              <select
                value={exchange}
                onChange={(e) => setExchange(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
              >
                <option value="NSE">NSE</option>
                <option value="BSE">BSE</option>
                <option value="NFO">NFO (Futures/Options)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Price (₹)</label>
              <input
                type="number"
                step="0.05"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Quantity</label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Stop Loss (₹)</label>
              <input
                type="number"
                step="0.05"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Target Profit (₹)</label>
              <input
                type="number"
                step="0.05"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Risk Sizing Preview Card */}
          <div className="bg-[#0A0A0B] p-2.5 border border-[#1F2937] text-[11px] space-y-1 font-mono text-[#94A3B8]">
            <div className="flex justify-between">
              <span className="text-[#64748B]">Capital Exposure:</span>
              <span className="font-bold text-white">₹{capitalExposure.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Total Max Risk:</span>
              <span className="text-red-400 font-bold">₹{totalRisk.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Risk:Reward Ratio:</span>
              <span className="text-emerald-400 font-bold">{rrRatio}:1</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full py-2 text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 ${
              side === 'BUY'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-black'
                : 'bg-red-600 hover:bg-red-500 text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'VALIDATING RISK & DISPATCHING...' : `CONFIRM ${side} ORDER`}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
