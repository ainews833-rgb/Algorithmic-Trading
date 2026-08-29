'use client';

import React, { useState } from 'react';
import { Position } from '@/lib/types/trading';
import { Shield, Edit3, XCircle, TrendingUp, TrendingDown, Sliders } from 'lucide-react';

interface PositionsViewProps {
  positions: Position[];
  onClosePosition: (positionId: string, options?: { quantityToClose?: number; reason?: string }) => void;
  onUpdateRiskLevels: (positionId: string, stopLoss?: number, target?: number) => void;
}

export function PositionsView({ positions, onClosePosition, onUpdateRiskLevels }: PositionsViewProps) {
  const [selectedPosForEdit, setSelectedPosForEdit] = useState<Position | null>(null);
  const [selectedPosForClose, setSelectedPosForClose] = useState<Position | null>(null);
  const [closeQty, setCloseQty] = useState<string>('');
  const [closeReason, setCloseReason] = useState<string>('Manual position reduction');

  const [editSL, setEditSL] = useState<string>('');
  const [editTarget, setEditTarget] = useState<string>('');

  const openEditModal = (pos: Position) => {
    setSelectedPosForEdit(pos);
    setEditSL(pos.stopLoss?.toString() || '');
    setEditTarget(pos.target?.toString() || '');
  };

  const openCloseModal = (pos: Position) => {
    setSelectedPosForClose(pos);
    setCloseQty(pos.quantity.toString());
  };

  const handleSaveRisk = () => {
    if (selectedPosForEdit) {
      onUpdateRiskLevels(
        selectedPosForEdit.positionId,
        editSL ? parseFloat(editSL) : undefined,
        editTarget ? parseFloat(editTarget) : undefined
      );
      setSelectedPosForEdit(null);
    }
  };

  const handleConfirmClose = () => {
    if (selectedPosForClose) {
      onClosePosition(selectedPosForClose.positionId, {
        quantityToClose: closeQty ? parseInt(closeQty) : undefined,
        reason: closeReason,
      });
      setSelectedPosForClose(null);
    }
  };

  const totalUnrealized = positions.reduce((acc, p) => acc + p.unrealizedPnL, 0);

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111113] border border-[#1F2937] p-3.5">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-white">Live Positions Portfolio</h2>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Active positions tracked by risk engine with automatic Stop-Loss & Target execution
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[10px] text-[#64748B] uppercase font-bold">Total Unrealized P&L</div>
            <div
              className={`text-base font-bold ${
                totalUnrealized >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {totalUnrealized >= 0 ? '+' : ''}₹{totalUnrealized.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>
      </div>

      {/* Positions Table */}
      <div className="bg-[#111113] border border-[#1F2937] overflow-hidden">
        {positions.length === 0 ? (
          <div className="p-10 text-center text-[#64748B] text-xs">
            No active positions in portfolio.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#1a1a1c] border-b border-[#1F2937] text-[#64748B] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3 font-bold">Symbol</th>
                  <th className="p-3 font-bold">Side</th>
                  <th className="p-3 font-bold">Product</th>
                  <th className="p-3 font-bold">Quantity</th>
                  <th className="p-3 font-bold">Avg Entry</th>
                  <th className="p-3 font-bold">LTP</th>
                  <th className="p-3 font-bold">Stop Loss</th>
                  <th className="p-3 font-bold">Target</th>
                  <th className="p-3 font-bold">Unrealized P&L</th>
                  <th className="p-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70 text-xs">
                {positions.map((pos) => {
                  const isProfit = pos.unrealizedPnL >= 0;
                  return (
                    <tr key={pos.positionId} className="hover:bg-[#1a1a1c]/60 transition-colors">
                      <td className="p-3">
                        <div className="font-bold text-white">{pos.symbol}</div>
                        <div className="text-[10px] text-[#64748B]">{pos.exchange} • {pos.strategyName}</div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-1.5 py-0.5 text-[9px] uppercase font-bold border ${
                            pos.side === 'LONG' ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/50' : 'bg-red-950/60 text-red-400 border-red-500/50'
                          }`}
                        >
                          {pos.side}
                        </span>
                      </td>
                      <td className="p-3 text-[#94A3B8]">{pos.productType}</td>
                      <td className="p-3 text-white font-bold">{pos.quantity}</td>
                      <td className="p-3 text-[#94A3B8]">₹{pos.averageEntryPrice.toFixed(2)}</td>
                      <td className="p-3 font-bold text-white">₹{pos.currentPrice.toFixed(2)}</td>
                      <td className="p-3 text-red-400/90 font-bold">{pos.stopLoss ? `₹${pos.stopLoss}` : '—'}</td>
                      <td className="p-3 text-emerald-400/90 font-bold">{pos.target ? `₹${pos.target}` : '—'}</td>
                      <td className="p-3">
                        <div className={`font-bold ${isProfit ? 'text-emerald-400' : 'text-red-400'}`}>
                          {isProfit ? '+' : ''}₹{pos.unrealizedPnL.toFixed(2)}
                        </div>
                        <div className={`text-[10px] ${isProfit ? 'text-emerald-400/80' : 'text-red-400/80'}`}>
                          {isProfit ? '+' : ''}{pos.unrealizedPnLPercent.toFixed(2)}%
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEditModal(pos)}
                            className="p-1.5 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] hover:text-white border border-[#1F2937] transition-colors"
                            title="Edit Stop Loss / Target"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openCloseModal(pos)}
                            className="px-2 py-1 bg-red-950 hover:bg-red-900 text-red-400 border border-red-500/60 text-[10px] font-bold uppercase tracking-wider transition-colors"
                          >
                            Exit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit SL/TP Modal */}
      {selectedPosForEdit && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#111113] border border-[#1F2937] max-w-sm w-full p-4 space-y-3 font-mono">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Edit Risk Parameters ({selectedPosForEdit.symbol})
            </h3>
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Stop Loss (₹)</label>
              <input
                type="number"
                step="0.05"
                value={editSL}
                onChange={(e) => setEditSL(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Target Profit (₹)</label>
              <input
                type="number"
                step="0.05"
                value={editTarget}
                onChange={(e) => setEditTarget(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setSelectedPosForEdit(null)}
                className="flex-1 py-1.5 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] border border-[#1F2937] text-xs font-bold uppercase tracking-wider"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveRisk}
                className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-black font-bold uppercase text-xs tracking-wider"
              >
                Update Levels
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit / Partial Exit Modal */}
      {selectedPosForClose && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#111113] border border-[#1F2937] max-w-sm w-full p-4 space-y-3 font-mono">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Close Position ({selectedPosForClose.symbol})
            </h3>
            <p className="text-[10px] text-[#64748B]">
              Open Qty: <strong className="text-white">{selectedPosForClose.quantity} units</strong> @ LTP ₹{selectedPosForClose.currentPrice}
            </p>
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Quantity to Exit</label>
              <input
                type="number"
                value={closeQty}
                onChange={(e) => setCloseQty(e.target.value)}
                max={selectedPosForClose.quantity}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Exit Reason / Journal Note</label>
              <input
                type="text"
                value={closeReason}
                onChange={(e) => setCloseReason(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setSelectedPosForClose(null)}
                className="flex-1 py-1.5 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] border border-[#1F2937] text-xs font-bold uppercase tracking-wider"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmClose}
                className="flex-1 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider"
              >
                Confirm Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
