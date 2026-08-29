'use client';

import React, { useState } from 'react';
import { RiskConfig, PositionSizingMethod } from '@/lib/types/trading';
import { Shield, Check, AlertCircle, Save, Sliders, Clock, DollarSign } from 'lucide-react';

interface RiskViewProps {
  riskConfig: RiskConfig;
  onUpdateRiskConfig: (updated: Partial<RiskConfig>) => Promise<void>;
}

export function RiskView({ riskConfig, onUpdateRiskConfig }: RiskViewProps) {
  const [formData, setFormData] = useState<RiskConfig>(riskConfig);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleChange = (field: keyof RiskConfig, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      await onUpdateRiskConfig(formData);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Top Banner */}
      <div className="bg-[#111113] border border-[#1F2937] p-3.5 flex items-center justify-between">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>Pre-Trade Risk Management & Safety Limits</span>
          </h2>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Strict algorithmic circuit breakers enforced before any order is submitted to broker
          </p>
        </div>

        {saveSuccess && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-950/80 text-emerald-400 border border-emerald-500/50 text-[10px] uppercase font-bold">
            <Check className="w-3.5 h-3.5" />
            <span>Parameters Saved & Active</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Capital & Trade Boundaries */}
        <div className="bg-[#111113] border border-[#1F2937] p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 border-b border-[#1F2937] pb-2">
            <DollarSign className="w-3.5 h-3.5 text-amber-400" />
            <span>Capital Allocation & Limits</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Total Trading Capital (₹)</label>
              <input
                type="number"
                value={formData.totalTradingCapital}
                onChange={(e) => handleChange('totalTradingCapital', parseFloat(e.target.value))}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Max Capital Per Trade (₹)</label>
              <input
                type="number"
                value={formData.maxCapitalPerTrade}
                onChange={(e) => handleChange('maxCapitalPerTrade', parseFloat(e.target.value))}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Max Simultaneous Exposure (₹)</label>
              <input
                type="number"
                value={formData.maxSimultaneousExposure}
                onChange={(e) => handleChange('maxSimultaneousExposure', parseFloat(e.target.value))}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
                required
              />
            </div>
          </div>
        </div>

        {/* Position Sizing & Loss Limits */}
        <div className="bg-[#111113] border border-[#1F2937] p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 border-b border-[#1F2937] pb-2">
            <Sliders className="w-3.5 h-3.5 text-emerald-400" />
            <span>Loss Protection & Sizing Formula</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Max Daily Loss Limit (₹)</label>
              <input
                type="number"
                value={formData.maxDailyLoss}
                onChange={(e) => handleChange('maxDailyLoss', parseFloat(e.target.value))}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-red-400 font-bold focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Max Daily Trades Count</label>
              <input
                type="number"
                value={formData.maxDailyTrades}
                onChange={(e) => handleChange('maxDailyTrades', parseInt(e.target.value))}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Max Open Positions</label>
              <input
                type="number"
                value={formData.maxOpenPositions}
                onChange={(e) => handleChange('maxOpenPositions', parseInt(e.target.value))}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Position Sizing Method</label>
              <select
                value={formData.positionSizingMethod}
                onChange={(e) => handleChange('positionSizingMethod', e.target.value as PositionSizingMethod)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
              >
                <option value="PERCENT_RISK">PERCENT_RISK (Risk Per Share / Account Risk)</option>
                <option value="FIXED_QUANTITY">FIXED_QUANTITY (Fixed units per trade)</option>
                <option value="PERCENT_CAPITAL">PERCENT_CAPITAL (% of total capital)</option>
                <option value="FIXED_AMOUNT">FIXED_AMOUNT (Fixed rupee amount per trade)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Max Risk Per Trade (%)</label>
              <input
                type="number"
                step="0.1"
                value={formData.maxRiskPerTradePercent}
                onChange={(e) => handleChange('maxRiskPerTradePercent', parseFloat(e.target.value))}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Max Units Per Position</label>
              <input
                type="number"
                value={formData.maxPositionSizeUnits}
                onChange={(e) => handleChange('maxPositionSizeUnits', parseInt(e.target.value))}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
                required
              />
            </div>
          </div>
        </div>

        {/* Session Hours */}
        <div className="bg-[#111113] border border-[#1F2937] p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 border-b border-[#1F2937] pb-2">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span>Trading Session Constraints</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Session Start Time (HH:MM)</label>
              <input
                type="text"
                value={formData.tradingSessionStart}
                onChange={(e) => handleChange('tradingSessionStart', e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] text-[#64748B] uppercase font-bold mb-1">Session End Time (HH:MM)</label>
              <input
                type="text"
                value={formData.tradingSessionEnd}
                onChange={(e) => handleChange('tradingSessionEnd', e.target.value)}
                className="w-full bg-[#0A0A0B] border border-[#1F2937] p-2 text-white focus:outline-none"
              />
            </div>

            <div className="flex items-center pt-4">
              <label className="flex items-center gap-2 text-white cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={formData.enforceSessionHours}
                  onChange={(e) => handleChange('enforceSessionHours', e.target.checked)}
                  className="rounded-none border-[#1F2937] bg-[#0A0A0B] text-emerald-500 focus:ring-0 w-4 h-4"
                />
                <span className="text-[11px] font-bold uppercase tracking-wider">Strictly Enforce Session Hours</span>
              </label>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-black text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Updating Risk Parameters...' : 'Save & Enforce Risk Rules'}</span>
        </button>
      </form>
    </div>
  );
}
