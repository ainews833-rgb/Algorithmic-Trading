'use client';

import React, { useState } from 'react';
import { SystemSettings, TradingMode } from '@/lib/types/trading';
import { Settings, ShieldAlert, Check, Copy, AlertTriangle, Radio, Key, Lock, RefreshCw, RadioTower } from 'lucide-react';

interface SettingsViewProps {
  settings: SystemSettings;
  onUpdateSettings: (updated: Partial<SystemSettings>) => Promise<void>;
  onSwitchMode: (mode: TradingMode, confirmationKey?: string) => Promise<{ success: boolean; error?: string }>;
  onTestDhanConnection: () => Promise<{ connected: boolean; latencyMs: number; message: string }>;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onSwitchMode,
  onTestDhanConnection,
}: SettingsViewProps) {
  const [activeMode, setActiveMode] = useState<TradingMode>(settings.tradingMode);
  const [liveConfirmPhrase, setLiveConfirmPhrase] = useState('');
  const [isModeModalOpen, setIsModeModalOpen] = useState(false);
  const [modeError, setModeError] = useState<string | null>(null);

  const [webhookSecret, setWebhookSecret] = useState(settings.webhookSecret || '');
  const [enableAuth, setEnableAuth] = useState(settings.enableWebhookAuth);
  const [dhanClientId, setDhanClientId] = useState(settings.dhanClientId || '');
  const [dhanToken, setDhanToken] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [dhanTestResult, setDhanTestResult] = useState<{ connected: boolean; latencyMs: number; message: string } | null>(null);
  const [isTestingDhan, setIsTestingDhan] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onUpdateSettings({
        webhookSecret,
        enableWebhookAuth: enableAuth,
        dhanClientId,
        ...(dhanToken ? { dhanAccessToken: dhanToken } : {}),
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleModeChange = async (targetMode: TradingMode) => {
    if (targetMode === 'LIVE') {
      setIsModeModalOpen(true);
      setModeError(null);
      return;
    }

    const res = await onSwitchMode(targetMode);
    if (res.success) {
      setActiveMode(targetMode);
    }
  };

  const handleConfirmLiveMode = async () => {
    setModeError(null);
    const res = await onSwitchMode('LIVE', liveConfirmPhrase);
    if (res.success) {
      setActiveMode('LIVE');
      setIsModeModalOpen(false);
      setLiveConfirmPhrase('');
    } else {
      setModeError(res.error || 'Failed to activate live trading');
    }
  };

  const handleTestDhan = async () => {
    setIsTestingDhan(true);
    try {
      const res = await onTestDhanConnection();
      setDhanTestResult(res);
    } catch (err: any) {
      setDhanTestResult({ connected: false, latencyMs: 0, message: err.message });
    } finally {
      setIsTestingDhan(false);
    }
  };

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Header Banner */}
      <div className="bg-[#111113] border border-[#1F2937] p-3.5 flex items-center justify-between">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2">
            <Settings className="w-4 h-4 text-emerald-400" />
            <span>System Configuration & Gateway Credentials</span>
          </h2>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Trading engine modes, TradingView alert webhook secrets, and DhanHQ broker connectivity
          </p>
        </div>

        {saveSuccess && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-950/80 text-emerald-400 border border-emerald-500/50 text-[10px] uppercase font-bold">
            <Check className="w-3.5 h-3.5" />
            <span>Settings Saved</span>
          </div>
        )}
      </div>

      {/* Mode Switcher Card */}
      <div className="bg-[#111113] border border-[#1F2937] p-4 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 border-b border-[#1F2937] pb-2">
          <Radio className="w-3.5 h-3.5 text-indigo-400" />
          <span>Execution Engine Mode</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          {/* Paper Trading */}
          <div
            onClick={() => handleModeChange('PAPER')}
            className={`p-3 border cursor-pointer transition-all ${
              activeMode === 'PAPER'
                ? 'bg-indigo-950/30 border-indigo-500 text-white'
                : 'bg-[#0A0A0B] border-[#1F2937] text-[#94A3B8] hover:border-[#374151]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-[11px] text-white">PAPER TRADING</span>
              <span className="text-[9px] bg-indigo-950/60 text-indigo-400 border border-indigo-500/50 px-1.5 py-0.5 font-bold">
                SIMULATION
              </span>
            </div>
            <p className="text-[10px] text-[#64748B]">
              Zero-risk local virtual execution. All fills, slippage, and charges simulated.
            </p>
          </div>

          {/* Live Trading */}
          <div
            onClick={() => handleModeChange('LIVE')}
            className={`p-3 border cursor-pointer transition-all ${
              activeMode === 'LIVE'
                ? 'bg-red-950/30 border-red-500 text-white animate-pulse'
                : 'bg-[#0A0A0B] border-[#1F2937] text-[#94A3B8] hover:border-[#374151]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-[11px] text-red-400">LIVE TRADING</span>
              <span className="text-[9px] bg-red-950/60 text-red-400 border border-red-500/50 px-1.5 py-0.5 font-bold">
                REAL MONEY
              </span>
            </div>
            <p className="text-[10px] text-[#64748B]">
              Direct API execution to DhanHQ broker. Requires safety phrase confirmation.
            </p>
          </div>

          {/* Backtest Mode */}
          <div
            onClick={() => handleModeChange('BACKTEST')}
            className={`p-3 border cursor-pointer transition-all ${
              activeMode === 'BACKTEST'
                ? 'bg-[#1a1a1c] border-emerald-500 text-white'
                : 'bg-[#0A0A0B] border-[#1F2937] text-[#94A3B8] hover:border-[#374151]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-[11px] text-white">HISTORICAL BACKTEST</span>
              <span className="text-[9px] bg-[#1a1a1c] text-[#94A3B8] border border-[#1F2937] px-1.5 py-0.5 font-bold">
                OFFLINE
              </span>
            </div>
            <p className="text-[10px] text-[#64748B]">
              Evaluates quantitative strategies over synthetic and historical market series.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-4">
        {/* TradingView Webhook Configuration */}
        <div className="bg-[#111113] border border-[#1F2937] p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 border-b border-[#1F2937] pb-2">
            <RadioTower className="w-3.5 h-3.5 text-emerald-400" />
            <span>TradingView Webhook Integration</span>
          </h3>

          <div className="space-y-3 text-xs font-mono">
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Webhook Endpoint URL (Target for TradingView alerts)</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value="https://<your-app-domain>/api/webhook/tradingview"
                  className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Webhook Secret / Passkey Token</label>
                <input
                  type="text"
                  value={webhookSecret}
                  onChange={(e) => setWebhookSecret(e.target.value)}
                  placeholder="e.g. quantum_trade_secure_key_2025"
                  className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none placeholder-[#64748B]"
                />
              </div>

              <div className="flex items-center pt-4">
                <label className="flex items-center gap-2 text-white cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={enableAuth}
                    onChange={(e) => setEnableAuth(e.target.checked)}
                    className="rounded-none border-[#1F2937] bg-[#0A0A0B] text-emerald-500 focus:ring-0 w-4 h-4"
                  />
                  <span className="text-[11px] font-bold uppercase tracking-wider">Enforce Passkey / HMAC Authentication</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* DhanHQ Broker Credentials */}
        <div className="bg-[#111113] border border-[#1F2937] p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1F2937] pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Key className="w-3.5 h-3.5 text-amber-400" />
              <span>DhanHQ API Credentials</span>
            </h3>

            <button
              type="button"
              onClick={handleTestDhan}
              disabled={isTestingDhan}
              className="px-2.5 py-1 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] hover:text-white border border-[#1F2937] text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${isTestingDhan ? 'animate-spin' : ''}`} />
              <span>Test Connection</span>
            </button>
          </div>

          {dhanTestResult && (
            <div
              className={`p-2.5 text-xs font-mono border ${
                dhanTestResult.connected
                  ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                  : 'bg-[#0A0A0B] border-[#1F2937] text-[#94A3B8]'
              }`}
            >
              <div className="font-bold mb-0.5">Status: {dhanTestResult.message}</div>
              <div className="text-[10px] text-[#64748B]">Response Latency: {dhanTestResult.latencyMs}ms</div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Dhan Client ID</label>
              <input
                type="text"
                value={dhanClientId}
                onChange={(e) => setDhanClientId(e.target.value)}
                placeholder="1000000001"
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none placeholder-[#64748B]"
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Dhan Access Token (JWT)</label>
              <input
                type="password"
                value={dhanToken}
                onChange={(e) => setDhanToken(e.target.value)}
                placeholder="Paste new token to update"
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none placeholder-[#64748B]"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-black text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
        >
          <span>{isSaving ? 'Saving...' : 'Save System Settings'}</span>
        </button>
      </form>

      {/* Live Trading Confirmation Modal */}
      {isModeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#111113] border border-red-800 max-w-md w-full p-4 space-y-3 font-mono">
            <div className="flex items-center gap-3 border-b border-[#1F2937] pb-2">
              <div className="w-8 h-8 bg-red-950/60 border border-red-500/50 flex items-center justify-center text-red-400">
                <AlertTriangle className="w-4 h-4 animate-pulse" />
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-red-300">Activate LIVE Real-Money Trading</h3>
                <p className="text-[10px] text-[#64748B]">High Risk: Real orders will be dispatched to broker</p>
              </div>
            </div>

            {modeError && (
              <div className="p-2 bg-red-950/60 border border-red-500/50 text-red-300 text-xs font-mono">
                {modeError}
              </div>
            )}

            <div className="p-3 bg-[#0A0A0B] border border-[#1F2937] space-y-2 text-xs font-mono">
              <p className="text-[#94A3B8] text-[11px]">
                To confirm switching to LIVE trading, please type the exact phrase:
              </p>
              <div className="text-amber-400 font-bold bg-[#111113] p-2 select-all border border-[#1F2937] text-xs">
                I_CONFIRM_LIVE_REAL_MONEY_TRADING
              </div>
              <input
                type="text"
                value={liveConfirmPhrase}
                onChange={(e) => setLiveConfirmPhrase(e.target.value)}
                placeholder="Type confirmation phrase here"
                className="w-full bg-[#111113] border border-[#1F2937] p-2 text-white font-mono text-xs focus:outline-none placeholder-[#64748B]"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => {
                  setIsModeModalOpen(false);
                  setLiveConfirmPhrase('');
                }}
                className="flex-1 py-1.5 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] border border-[#1F2937] text-xs font-bold uppercase tracking-wider"
              >
                Cancel (Keep Paper)
              </button>
              <button
                onClick={handleConfirmLiveMode}
                disabled={liveConfirmPhrase !== 'I_CONFIRM_LIVE_REAL_MONEY_TRADING'}
                className="flex-1 py-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Switch to Live
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
