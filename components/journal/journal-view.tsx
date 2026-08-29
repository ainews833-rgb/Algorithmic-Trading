'use client';

import React, { useState } from 'react';
import { TradeJournalEntry } from '@/lib/types/trading';
import { BookOpen, Download, Edit2, Check, X, Tag } from 'lucide-react';

interface JournalViewProps {
  journal: TradeJournalEntry[];
  onUpdateTradeNotes: (tradeId: string, notes?: string, tags?: string[]) => Promise<void>;
}

export function JournalView({ journal, onUpdateTradeNotes }: JournalViewProps) {
  const [selectedTrade, setSelectedTrade] = useState<TradeJournalEntry | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editTags, setEditTags] = useState('');
  const [filterStrategy, setFilterStrategy] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const filteredJournal = journal.filter((t) => {
    if (filterStrategy !== 'ALL' && t.strategy !== filterStrategy) return false;
    if (filterStatus !== 'ALL' && t.status !== filterStatus) return false;
    return true;
  });

  const handleOpenEdit = (t: TradeJournalEntry) => {
    setSelectedTrade(t);
    setEditNotes(t.notes || '');
    setEditTags(t.tags?.join(', ') || '');
  };

  const handleSaveNotes = async () => {
    if (selectedTrade) {
      const tagsArray = editTags
        .split(',')
        .map((x) => x.trim())
        .filter((x) => x.length > 0);
      await onUpdateTradeNotes(selectedTrade.tradeId, editNotes, tagsArray);
      setSelectedTrade(null);
    }
  };

  const exportCSV = () => {
    const headers = [
      'Trade ID',
      'Date',
      'Symbol',
      'Direction',
      'Strategy',
      'Entry Price',
      'Exit Price',
      'Quantity',
      'Gross PnL',
      'Charges',
      'Net PnL',
      'R-Multiple',
      'Duration (min)',
      'Status',
      'Notes',
    ];
    const rows = filteredJournal.map((t) => [
      t.tradeId,
      t.date,
      t.symbol,
      t.direction,
      `"${t.strategy}"`,
      t.entryPrice,
      t.exitPrice,
      t.quantity,
      t.grossPnL,
      t.charges,
      t.netPnL,
      t.rMultiple || 0,
      t.durationMinutes,
      t.status,
      `"${t.notes || ''}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `trade_journal_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111113] border border-[#1F2937] p-3.5">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-400" />
            <span>Algorithmic Trade Performance Journal</span>
          </h2>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Post-trade execution audit records, gross vs net P&L, brokerage attribution and trade psychology notes
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1 text-xs text-white font-mono focus:outline-none"
          >
            <option value="ALL">All Outcomes</option>
            <option value="WIN">WIN</option>
            <option value="LOSS">LOSS</option>
            <option value="BREAKEVEN">BREAKEVEN</option>
          </select>

          <button
            onClick={exportCSV}
            className="px-2.5 py-1 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] hover:text-white border border-[#1F2937] text-[10px] font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3 h-3" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Journal Table */}
      <div className="bg-[#111113] border border-[#1F2937] overflow-hidden">
        {filteredJournal.length === 0 ? (
          <div className="p-10 text-center text-[#64748B] text-xs">
            No completed trade entries found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#1a1a1c] border-b border-[#1F2937] text-[#64748B] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3 font-bold">Date</th>
                  <th className="p-3 font-bold">Symbol</th>
                  <th className="p-3 font-bold">Dir</th>
                  <th className="p-3 font-bold">Strategy</th>
                  <th className="p-3 font-bold">Entry / Exit</th>
                  <th className="p-3 font-bold">Qty</th>
                  <th className="p-3 font-bold">Charges</th>
                  <th className="p-3 font-bold">Net P&L</th>
                  <th className="p-3 font-bold">R:R</th>
                  <th className="p-3 font-bold">Outcome</th>
                  <th className="p-3 font-bold text-right">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70 text-xs">
                {filteredJournal.map((t) => {
                  const isWin = t.netPnL > 0;
                  return (
                    <tr key={t.tradeId} className="hover:bg-[#1a1a1c]/60 transition-colors">
                      <td className="p-3 text-[#64748B] text-[10px]">{t.date}</td>
                      <td className="p-3 font-bold text-white">{t.symbol}</td>
                      <td className="p-3">
                        <span
                          className={`px-1.5 py-0.5 text-[9px] font-bold uppercase border ${
                            t.direction === 'LONG'
                              ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/50'
                              : 'bg-red-950/60 text-red-400 border-red-500/50'
                          }`}
                        >
                          {t.direction}
                        </span>
                      </td>
                      <td className="p-3 text-[#94A3B8] max-w-[150px] truncate" title={t.strategy}>
                        {t.strategy}
                      </td>
                      <td className="p-3 text-white">
                        ₹{t.entryPrice} &rarr; ₹{t.exitPrice}
                      </td>
                      <td className="p-3 text-white">{t.quantity}</td>
                      <td className="p-3 text-[#64748B]">₹{t.charges.toFixed(2)}</td>
                      <td className="p-3">
                        <span className={`font-bold ${isWin ? 'text-emerald-400' : 'text-red-400'}`}>
                          {isWin ? '+' : ''}₹{t.netPnL.toFixed(2)}
                        </span>
                      </td>
                      <td className="p-3 text-[#94A3B8]">
                        {t.rMultiple !== undefined ? `${t.rMultiple}R` : '—'}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-1.5 py-0.5 text-[9px] font-bold uppercase border ${
                            t.status === 'WIN'
                              ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/50'
                              : t.status === 'LOSS'
                              ? 'bg-red-950/60 text-red-400 border-red-500/50'
                              : 'bg-[#1a1a1c] text-[#94A3B8] border-[#1F2937]'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleOpenEdit(t)}
                          className="p-1 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] hover:text-white border border-[#1F2937] transition-colors"
                          title="Add / Edit Notes"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Notes Modal */}
      {selectedTrade && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#111113] border border-[#1F2937] max-w-md w-full p-4 space-y-3 font-mono">
            <div className="flex items-center justify-between pb-2 border-b border-[#1F2937]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                Trade Reflection & Notes ({selectedTrade.symbol})
              </h3>
              <button onClick={() => setSelectedTrade(null)} className="text-[#64748B] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Psychology & Execution Notes</label>
              <textarea
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="E.g., Followed plan precisely, no hesitation on SL trigger..."
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Tags (Comma-separated)</label>
              <input
                type="text"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                placeholder="A_PLUS_SETUP, MORNING_ORB, SLIPPAGE"
                className="w-full bg-[#0A0A0B] border border-[#1F2937] px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setSelectedTrade(null)}
                className="flex-1 py-1.5 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] border border-[#1F2937] text-xs font-bold uppercase tracking-wider"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveNotes}
                className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-black text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Save Notes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
