'use client';

import React, { useState, useEffect } from 'react';
import { StructuredLog, LogLevel, LogCategory } from '@/lib/types/trading';
import { Terminal, RefreshCw, Trash2, Search, Filter } from 'lucide-react';

interface LogsViewProps {
  logs: StructuredLog[];
  onRefreshLogs: () => void;
  onClearLogs: () => Promise<void>;
}

export function LogsView({ logs, onRefreshLogs, onClearLogs }: LogsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedLevel, setSelectedLevel] = useState<string>('ALL');

  const filteredLogs = logs.filter((log) => {
    if (selectedCategory !== 'ALL' && log.category !== selectedCategory) return false;
    if (selectedLevel !== 'ALL' && log.level !== selectedLevel) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchMsg = log.message.toLowerCase().includes(q);
      const matchCat = log.category.toLowerCase().includes(q);
      return matchMsg || matchCat;
    }
    return true;
  });

  const getLevelBadge = (lvl: LogLevel) => {
    const map: Record<LogLevel, { bg: string; text: string; border: string }> = {
      INFO: { bg: 'bg-blue-950/60', text: 'text-blue-400', border: 'border-blue-500/50' },
      WARN: { bg: 'bg-amber-950/60', text: 'text-amber-400', border: 'border-amber-500/50' },
      ERROR: { bg: 'bg-red-950/60', text: 'text-red-400', border: 'border-red-500/50' },
      SUCCESS: { bg: 'bg-emerald-950/60', text: 'text-emerald-400', border: 'border-emerald-500/50' },
      DEBUG: { bg: 'bg-[#1a1a1c]', text: 'text-[#94A3B8]', border: 'border-[#1F2937]' },
    };
    const c = map[lvl] || { bg: 'bg-[#1a1a1c]', text: 'text-[#94A3B8]', border: 'border-[#1F2937]' };
    return (
      <span className={`px-1.5 py-0.5 text-[9px] uppercase font-bold font-mono border ${c.bg} ${c.text} ${c.border}`}>
        {lvl}
      </span>
    );
  };

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Header & Controls Bar */}
      <div className="bg-[#111113] border border-[#1F2937] p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-400" />
          <h2 className="text-xs font-bold uppercase tracking-widest text-white">Structured Audit Telemetry Stream</h2>
          <span className="text-[10px] text-[#64748B]">({filteredLogs.length} entries)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search logs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-[#0A0A0B] border border-[#1F2937] pl-8 pr-2.5 py-1 text-white text-xs font-mono focus:outline-none placeholder-[#64748B]"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-[#0A0A0B] border border-[#1F2937] px-2 py-1 text-xs text-white font-mono focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            <option value="SIGNAL">SIGNAL</option>
            <option value="RISK">RISK</option>
            <option value="ORDER">ORDER</option>
            <option value="POSITION">POSITION</option>
            <option value="WEBHOOK">WEBHOOK</option>
            <option value="BROKER">BROKER</option>
            <option value="SECURITY">SECURITY</option>
            <option value="SYSTEM">SYSTEM</option>
          </select>

          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="bg-[#0A0A0B] border border-[#1F2937] px-2 py-1 text-xs text-white font-mono focus:outline-none"
          >
            <option value="ALL">All Levels</option>
            <option value="INFO">INFO</option>
            <option value="WARN">WARN</option>
            <option value="ERROR">ERROR</option>
            <option value="SUCCESS">SUCCESS</option>
          </select>

          <button
            onClick={onRefreshLogs}
            className="p-1.5 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] hover:text-white border border-[#1F2937] transition-colors"
            title="Refresh logs"
          >
            <RefreshCw className="w-3 h-3" />
          </button>

          <button
            onClick={onClearLogs}
            className="p-1.5 bg-[#1a1a1c] hover:bg-red-950 hover:text-red-400 text-[#94A3B8] border border-[#1F2937] transition-colors"
            title="Clear logs"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Terminal Log Console */}
      <div className="bg-[#0A0A0B] border border-[#1F2937] p-3 font-mono text-xs max-h-[600px] overflow-y-auto space-y-1.5">
        {filteredLogs.length === 0 ? (
          <div className="text-center py-10 text-[#64748B] text-xs">No logs found matching criteria.</div>
        ) : (
          filteredLogs.map((l) => (
            <div
              key={l.id}
              className="p-2 bg-[#111113] hover:bg-[#1a1a1c] border border-[#1F2937] transition-colors flex flex-col sm:flex-row sm:items-start gap-2"
            >
              <div className="flex items-center gap-2 shrink-0 text-[#64748B] text-[10px]">
                <span>{new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</span>
                {getLevelBadge(l.level)}
                <span className="px-1 py-0.5 bg-[#1a1a1c] border border-[#1F2937] text-[9px] text-[#94A3B8] font-bold">
                  {l.category}
                </span>
              </div>

              <div className="flex-1 text-[#94A3B8] break-words leading-relaxed text-[11px]">
                <span className="text-white">{l.message}</span>
                {l.metadata && Object.keys(l.metadata).length > 0 && (
                  <pre className="mt-1 p-1.5 bg-[#0A0A0B] text-[10px] text-[#64748B] overflow-x-auto border border-[#1F2937]">
                    {JSON.stringify(l.metadata, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
