'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Power,
  Zap,
  Activity,
  AlertTriangle,
  Play,
  Square,
  BookOpen,
  CheckCircle2,
  Lock,
  Radio,
} from 'lucide-react';
import { TradingMode } from '@/lib/types/trading';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isAlgoRunning: boolean;
  tradingMode: TradingMode;
  isKillSwitchActive: boolean;
  onToggleAlgo: () => void;
  onOpenKillSwitch: () => void;
  onOpenQuickTrade: () => void;
  onOpenDocs: () => void;
  dhanStatus: 'CONFIGURED' | 'MOCK_PAPER' | 'CONNECTED' | 'DISCONNECTED';
}

export function Header({
  activeTab,
  setActiveTab,
  isAlgoRunning,
  tradingMode,
  isKillSwitchActive,
  onToggleAlgo,
  onOpenKillSwitch,
  onOpenQuickTrade,
  onOpenDocs,
  dhanStatus,
}: HeaderProps) {
  const [timeStr, setTimeStr] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      setTimeStr(
        d.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'positions', label: 'Positions' },
    { id: 'orders', label: 'Orders' },
    { id: 'signals', label: 'Signals' },
    { id: 'strategies', label: 'Strategies' },
    { id: 'journal', label: 'Trade Journal' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'risk', label: 'Risk Controls' },
    { id: 'settings', label: 'Settings' },
    { id: 'logs', label: 'System Logs' },
    { id: 'testing', label: 'Test Suite' },
  ];

  return (
    <header className="border-b border-[#1F2937] bg-[#0A0A0B] sticky top-0 z-40">
      {/* Top Banner if Kill Switch is Active */}
      {isKillSwitchActive && (
        <div className="bg-red-950/90 border-b border-red-500 px-4 py-2 flex items-center justify-between text-red-200 text-xs font-mono">
          <div className="flex items-center gap-2 font-bold animate-pulse">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span className="tracking-widest uppercase">EMERGENCY KILL SWITCH ENGAGED — ALL TRADING & WEBHOOK EXECUTION HALTED</span>
          </div>
          <button
            onClick={onOpenKillSwitch}
            className="px-3 py-1 bg-red-900 hover:bg-red-800 text-white rounded-none border border-red-500 text-[10px] font-bold uppercase tracking-widest transition-colors"
          >
            Manage / Disarm
          </button>
        </div>
      )}

      {/* Main Top Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 border-b border-[#1F2937]">
          {/* Logo & Platform Title */}
          <div className="flex items-center space-x-6">
            <div>
              <h1 className="text-lg font-bold tracking-tighter text-white flex items-center">
                <span>QUANTUM</span>
                <span className="text-emerald-500 underline decoration-2 underline-offset-4 ml-0.5">CORE</span>
                <span className="text-[10px] font-mono text-[#64748B] ml-2 font-normal">v2.5.0</span>
              </h1>
              <div className="flex items-center space-x-2 mt-0.5">
                <div className={`w-2 h-2 rounded-full ${isAlgoRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></div>
                <span className={`text-[10px] uppercase tracking-widest font-bold ${isAlgoRunning ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {isAlgoRunning ? 'System Active' : 'System Standby'}
                </span>
              </div>
            </div>

            <div className="hidden sm:block h-8 w-px bg-[#1F2937]"></div>

            {/* Trading Mode Badge */}
            <div className="hidden sm:flex flex-col">
              <span className="text-[9px] text-[#64748B] uppercase font-bold tracking-wider">Trading Mode</span>
              <div className="flex space-x-1 mt-0.5">
                <span
                  className={`px-2 py-0.5 rounded-none text-[10px] font-bold font-mono uppercase border ${
                    tradingMode === 'PAPER'
                      ? 'bg-blue-900/30 text-blue-400 border-blue-500/50'
                      : 'text-[#475569] border-[#1F2937]'
                  }`}
                >
                  Paper
                </span>
                <span
                  className={`px-2 py-0.5 rounded-none text-[10px] font-bold font-mono uppercase border ${
                    tradingMode === 'LIVE'
                      ? 'bg-red-950/60 text-red-400 border-red-500 animate-pulse'
                      : 'text-[#475569] border-[#1F2937]'
                  }`}
                >
                  Live
                </span>
              </div>
            </div>
          </div>

          {/* Center Telemetry Status */}
          <div className="hidden lg:flex items-center space-x-6">
            <div className="text-right">
              <p className="text-[9px] text-[#64748B] uppercase font-bold tracking-wider">Webhook Gateway</p>
              <p className="text-xs font-mono text-emerald-400 font-semibold flex items-center justify-end gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                CONNECTED
              </p>
            </div>
            <div className="text-right">
              <p className="text-[9px] text-[#64748B] uppercase font-bold tracking-wider">Broker API</p>
              <p className="text-xs font-mono text-emerald-400 font-semibold">
                {dhanStatus === 'CONNECTED' ? 'OK: 38ms' : 'SIM: 2ms'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[9px] text-[#64748B] uppercase font-bold tracking-wider">Local Clock</p>
              <p className="text-xs font-mono text-[#E2E8F0] font-semibold">{timeStr || '00:00:00'} IST</p>
            </div>
          </div>

          {/* Action Controls */}
          <div className="flex items-center space-x-2.5">
            {/* Algo On/Off Toggle Button */}
            <button
              onClick={onToggleAlgo}
              title={isAlgoRunning ? 'Pause algorithmic strategy triggers' : 'Enable algorithmic strategy triggers'}
              className={`px-3 py-1.5 rounded-none text-xs font-mono font-bold flex items-center gap-1.5 border transition-all ${
                isAlgoRunning
                  ? 'bg-emerald-950/40 hover:bg-emerald-950/80 text-emerald-400 border-emerald-500/50'
                  : 'bg-amber-950/40 hover:bg-amber-950/80 text-amber-400 border-amber-500/50'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span className="tracking-wider uppercase">ALGO: {isAlgoRunning ? 'RUNNING' : 'PAUSED'}</span>
            </button>

            {/* Quick Order Button */}
            <button
              onClick={onOpenQuickTrade}
              className="px-3 py-1.5 rounded-none text-xs font-mono font-bold bg-[#111113] hover:bg-[#1a1a1c] text-[#E2E8F0] border border-[#1F2937] flex items-center gap-1.5 transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline tracking-wider uppercase">New Order</span>
            </button>

            {/* Documentation / Guide */}
            <button
              onClick={onOpenDocs}
              className="p-1.5 rounded-none bg-[#111113] hover:bg-[#1a1a1c] text-[#94A3B8] border border-[#1F2937] transition-colors"
              title="Webhook & Dhan Setup Docs"
            >
              <BookOpen className="w-4 h-4" />
            </button>

            {/* Emergency Kill Switch Button */}
            <button
              onClick={onOpenKillSwitch}
              className="bg-red-950 border border-red-500 text-red-400 px-3.5 py-1.5 rounded-none flex items-center space-x-1.5 hover:bg-red-900 transition-colors shadow-sm"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-red-500 animate-pulse" />
              <span className="text-[11px] font-bold uppercase tracking-widest font-mono">Kill Switch</span>
            </button>
          </div>
        </div>

        {/* Technical Navigation Bar Tabs */}
        <div className="flex space-x-1 overflow-x-auto no-scrollbar py-1.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider transition-colors border-b-2 ${
                  isActive
                    ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400 font-bold'
                    : 'border-transparent text-[#64748B] hover:text-[#E2E8F0] hover:bg-[#1F2937]/50 font-medium'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
