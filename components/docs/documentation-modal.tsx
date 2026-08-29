'use client';

import React, { useState } from 'react';
import { X, BookOpen, Code, Copy, Check, Shield, Radio, Key } from 'lucide-react';

interface DocumentationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DocumentationModal({ isOpen, onClose }: DocumentationModalProps) {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  if (!isOpen) return null;

  const copyCode = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const pineScriptCode = `//@version=5
strategy("QuantTerminal Dynamic EMA Strategy", overlay=true, initial_capital=500000, default_qty_type=strategy.percent_of_equity, default_qty_value=10)

fastEMA = ta.ema(close, 9)
slowEMA = ta.ema(close, 21)

plot(fastEMA, "Fast EMA 9", color=color.emerald)
plot(slowEMA, "Slow EMA 21", color=color.orange)

longCondition = ta.crossover(fastEMA, slowEMA)
shortCondition = ta.crossunder(fastEMA, slowEMA)

if (longCondition)
    strategy.entry("Long", strategy.long)
    alert('{"signalId":"tv_' + syminfo.ticker + '_buy_' + str.tostring(time) + '","symbol":"' + syminfo.ticker + '","exchange":"NSE","action":"BUY","entry":' + str.tostring(close) + ',"stopLoss":' + str.tostring(close * 0.985) + ',"target":' + str.tostring(close * 1.03) + ',"strategy":"EMA 9/21","timeframe":"' + timeframe.period + '","timestamp":"' + str.tostring(time) + '","passkey":"YOUR_WEBHOOK_PASSKEY"}', alert.freq_once_per_bar_close)

if (shortCondition)
    strategy.close("Long")
    alert('{"signalId":"tv_' + syminfo.ticker + '_exit_' + str.tostring(time) + '","symbol":"' + syminfo.ticker + '","exchange":"NSE","action":"EXIT","entry":' + str.tostring(close) + ',"strategy":"EMA 9/21","timeframe":"' + timeframe.period + '","timestamp":"' + str.tostring(time) + '","passkey":"YOUR_WEBHOOK_PASSKEY"}', alert.freq_once_per_bar_close)`;

  const jsonSchema = `{
  "signalId": "sig_tv_reliance_buy_1700000000",
  "symbol": "RELIANCE",
  "exchange": "NSE",
  "action": "BUY",
  "entry": 1450.00,
  "stopLoss": 1430.00,
  "target": 1490.00,
  "quantity": 10,
  "strategy": "EMA 9/21 Dynamic Cross",
  "timeframe": "15m",
  "timestamp": "2026-08-25T06:15:00.000Z",
  "passkey": "YOUR_WEBHOOK_PASSKEY"
}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="bg-[#111113] border border-[#1F2937] max-w-3xl w-full max-h-[85vh] overflow-y-auto p-4 space-y-4 font-mono select-none">
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-[#1F2937]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-emerald-950/60 border border-emerald-500/50 flex items-center justify-center text-emerald-400">
              <BookOpen className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-bold uppercase tracking-widest text-white">Quant Terminal Integration & Setup Guide</h2>
              <p className="text-[10px] text-[#64748B]">TradingView webhooks, DhanHQ credentials, and Safety standards</p>
            </div>
          </div>

          <button onClick={onClose} className="text-[#64748B] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section 1: TradingView Webhook Bridge */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-emerald-400" />
              <span>1. TradingView Webhook Alert Setup</span>
            </h3>
            <button
              onClick={() => copyCode('json', jsonSchema)}
              className="text-[10px] text-[#94A3B8] hover:text-white flex items-center gap-1 font-mono uppercase font-bold"
            >
              {copiedSection === 'json' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedSection === 'json' ? 'Copied' : 'Copy JSON'}</span>
            </button>
          </div>
          <p className="text-[11px] text-[#64748B] leading-relaxed">
            In TradingView, create a new Alert and check <strong className="text-white">Webhook URL</strong>. Enter your webhook endpoint URL:{' '}
            <code className="text-emerald-400 font-mono bg-[#0A0A0B] px-1.5 py-0.5 border border-[#1F2937]">
              https://&lt;your-domain&gt;/api/webhook/tradingview
            </code>
            . In the <strong className="text-white">Message</strong> box, supply valid JSON:
          </p>
          <pre className="p-2.5 bg-[#0A0A0B] text-xs font-mono text-[#94A3B8] border border-[#1F2937] overflow-x-auto">
            {jsonSchema}
          </pre>
        </div>

        {/* Section 2: PineScript Strategy Template */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Code className="w-3.5 h-3.5 text-amber-400" />
              <span>2. Ready-to-Use PineScript Alert Generator</span>
            </h3>
            <button
              onClick={() => copyCode('pine', pineScriptCode)}
              className="text-[10px] text-[#94A3B8] hover:text-white flex items-center gap-1 font-mono uppercase font-bold"
            >
              {copiedSection === 'pine' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedSection === 'pine' ? 'Copied Script' : 'Copy PineScript'}</span>
            </button>
          </div>
          <pre className="p-2.5 bg-[#0A0A0B] text-xs font-mono text-[#94A3B8] border border-[#1F2937] overflow-x-auto max-h-40">
            {pineScriptCode}
          </pre>
        </div>

        {/* Section 3: DhanHQ Setup */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
            <Key className="w-3.5 h-3.5 text-blue-400" />
            <span>3. DhanHQ API Token Generation</span>
          </h3>
          <ol className="list-decimal list-inside text-xs text-[#64748B] space-y-1 leading-relaxed font-mono">
            <li>Log in to your Dhan web dashboard (web.dhan.co) and navigate to <strong className="text-white">Access &amp; APIs</strong>.</li>
            <li>Generate a new <strong className="text-white">Access Token (JWT)</strong> with trading permissions.</li>
            <li>Copy your <strong className="text-white">Client ID</strong> and <strong className="text-white">Access Token</strong> into the Settings tab.</li>
            <li>Click <strong className="text-white">Test Connection</strong> to verify live broker ping and funds balance.</li>
          </ol>
        </div>

        {/* Section 4: Safety Safeguards */}
        <div className="p-3 bg-[#0A0A0B] border border-[#1F2937] space-y-1.5 text-xs font-mono">
          <h4 className="font-bold text-emerald-400 text-xs uppercase tracking-wider flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            <span>Production Safety Principles Enforced</span>
          </h4>
          <ul className="list-disc list-inside text-[#64748B] space-y-0.5 leading-relaxed text-[11px]">
            <li><strong className="text-white">Default Paper Execution:</strong> All live trading is isolated by default.</li>
            <li><strong className="text-white">Fail-Fast Pre-Trade Pipeline:</strong> Every incoming trade must pass 12 risk checks before routing.</li>
            <li><strong className="text-white">Emergency Kill Switch:</strong> One-click liquidation and trading halt disarmable only with secure phrase.</li>
            <li><strong className="text-white">Replay Attack Shield:</strong> Nonces and timestamps prevent stale or duplicate order dispatch.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
