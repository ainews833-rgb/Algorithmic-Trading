'use client';

import React, { useState } from 'react';
import { ShieldAlert, AlertTriangle, Check, X, Lock, RefreshCw } from 'lucide-react';

interface EmergencyKillModalProps {
  isOpen: boolean;
  onClose: () => void;
  isKillSwitchActive: boolean;
  killSwitchReason?: string;
  onTriggerKillSwitch: (reason: string, closePositions: boolean, cancelPendingOrders: boolean) => Promise<void>;
  onResetKillSwitch: (confirmationKey: string) => Promise<boolean>;
}

export function EmergencyKillModal({
  isOpen,
  onClose,
  isKillSwitchActive,
  killSwitchReason,
  onTriggerKillSwitch,
  onResetKillSwitch,
}: EmergencyKillModalProps) {
  const [reason, setReason] = useState('Manual Risk Emergency Stop triggered from dashboard');
  const [closePositions, setClosePositions] = useState(true);
  const [cancelOrders, setCancelOrders] = useState(true);
  const [resetPhrase, setResetPhrase] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  if (!isOpen) return null;

  const handleTrigger = async () => {
    setIsSubmitting(true);
    setFeedback(null);
    try {
      await onTriggerKillSwitch(reason, closePositions, cancelOrders);
      setFeedback({ text: 'Kill Switch activated successfully. All algorithmic actions stopped.', isError: false });
    } catch (err: any) {
      setFeedback({ text: err.message || 'Failed to trigger kill switch', isError: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = async () => {
    if (resetPhrase !== 'CONFIRM_RESET_KILL_SWITCH') {
      setFeedback({ text: 'You must enter exact phrase "CONFIRM_RESET_KILL_SWITCH"', isError: true });
      return;
    }
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const ok = await onResetKillSwitch(resetPhrase);
      if (ok) {
        setFeedback({ text: 'Kill Switch disarmed. Trading resumed.', isError: false });
        setTimeout(() => onClose(), 1200);
      } else {
        setFeedback({ text: 'Reset failed. Check confirmation phrase.', isError: true });
      }
    } catch (err: any) {
      setFeedback({ text: err.message || 'Reset failed', isError: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="bg-[#111113] border border-red-800 max-w-lg w-full p-4 relative font-mono select-none">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-[#64748B] hover:text-white transition-colors p-1"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-3 pb-2 border-b border-[#1F2937]">
          <div className="w-8 h-8 bg-red-950/80 border border-red-800 flex items-center justify-center text-red-400">
            <ShieldAlert className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2">
              Emergency Kill Switch Controls
            </h2>
            <p className="text-[10px] text-[#64748B]">
              State: {isKillSwitchActive ? (
                <span className="text-red-400 font-bold uppercase">🚨 ACTIVE (TRADING FROZEN)</span>
              ) : (
                <span className="text-emerald-400 font-bold uppercase">READY (NORMAL OPERATION)</span>
              )}
            </p>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-2.5 text-xs font-mono mb-3 border ${
              feedback.isError
                ? 'bg-red-950/60 border-red-800 text-red-200'
                : 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {!isKillSwitchActive ? (
          /* Activation Panel */
          <div className="space-y-3">
            <div className="p-2.5 bg-red-950/30 border border-red-900/50 text-[11px] text-red-300 leading-relaxed">
              <strong className="text-red-200">Warning:</strong> Activating the emergency kill switch will immediately reject all incoming TradingView webhooks, pause algorithmic strategy execution, and prevent all order placements.
            </div>

            <div>
              <label className="block text-[10px] uppercase font-bold text-[#64748B] mb-1">Reason for Trigger</label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-red-500"
              />
            </div>

            <div className="space-y-1.5 pt-1 text-xs">
              <label className="flex items-center gap-2 text-[#94A3B8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={closePositions}
                  onChange={(e) => setClosePositions(e.target.checked)}
                  className="rounded-none border-[#1F2937] bg-[#0A0A0B] text-red-600 focus:ring-0 w-4 h-4"
                />
                <span className="text-[11px]">Market exit & liquidate all open positions immediately</span>
              </label>

              <label className="flex items-center gap-2 text-[#94A3B8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cancelOrders}
                  onChange={(e) => setCancelOrders(e.target.checked)}
                  className="rounded-none border-[#1F2937] bg-[#0A0A0B] text-red-600 focus:ring-0 w-4 h-4"
                />
                <span className="text-[11px]">Cancel all pending & working orders</span>
              </label>
            </div>

            <button
              onClick={handleTrigger}
              disabled={isSubmitting}
              className="w-full mt-2 py-2 px-3 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'ENGAGING KILL SWITCH...' : 'ENGAGE EMERGENCY STOP NOW'}</span>
            </button>
          </div>
        ) : (
          /* Disarm Panel */
          <div className="space-y-3">
            <div className="p-2.5 bg-[#0A0A0B] border border-red-800 text-xs font-mono text-[#94A3B8]">
              <div className="text-red-400 font-bold mb-1">CURRENT ACTIVE STATUS:</div>
              <div>Reason: {killSwitchReason || 'Manual Trigger'}</div>
              <div className="text-[#64748B] text-[10px] mt-0.5">All new incoming trades are being rejected at gateway.</div>
            </div>

            <div className="p-2.5 bg-[#0A0A0B] border border-[#1F2937] space-y-1.5 text-xs">
              <label className="block text-[10px] uppercase font-bold text-[#64748B]">
                To disarm and resume algorithmic trading, type exact phrase:
              </label>
              <div className="font-mono text-xs text-amber-400 bg-[#111113] px-2 py-1 border border-[#1F2937] select-all">
                CONFIRM_RESET_KILL_SWITCH
              </div>
              <input
                type="text"
                placeholder="Type CONFIRM_RESET_KILL_SWITCH"
                value={resetPhrase}
                onChange={(e) => setResetPhrase(e.target.value)}
                className="w-full bg-[#111113] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500 mt-1"
              />
            </div>

            <button
              onClick={handleReset}
              disabled={isSubmitting || resetPhrase !== 'CONFIRM_RESET_KILL_SWITCH'}
              className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-black text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>DISARM KILL SWITCH & RESTORE ALGO</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
