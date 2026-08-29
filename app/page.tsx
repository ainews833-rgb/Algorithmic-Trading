'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Header } from '@/components/layout/header';
import { DashboardView } from '@/components/dashboard/dashboard-view';
import { PositionsView } from '@/components/positions/positions-view';
import { OrdersView } from '@/components/orders/orders-view';
import { SignalsView } from '@/components/signals/signals-view';
import { StrategiesView } from '@/components/strategies/strategies-view';
import { JournalView } from '@/components/journal/journal-view';
import { AnalyticsView } from '@/components/analytics/analytics-view';
import { RiskView } from '@/components/risk/risk-view';
import { SettingsView } from '@/components/settings/settings-view';
import { LogsView } from '@/components/logs/logs-view';
import { TestSuiteView } from '@/components/testing/test-suite-view';
import { QuickTradeModal } from '@/components/dashboard/quick-trade-modal';
import { EmergencyKillModal } from '@/components/dashboard/emergency-kill-modal';
import { DocumentationModal } from '@/components/docs/documentation-modal';
import {
  TradingMode,
  Position,
  Order,
  Signal,
  StrategyDefinition,
  TradeJournalEntry,
  AnalyticsSummary,
  RiskConfig,
  SystemSettings,
  StructuredLog,
  OrderSide,
  SignalAction,
  BacktestResult,
} from '@/lib/types/trading';

export default function TradingTerminalApp() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Core State
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [strategies, setStrategies] = useState<StrategyDefinition[]>([]);
  const [journal, setJournal] = useState<TradeJournalEntry[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [riskConfig, setRiskConfig] = useState<RiskConfig | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [logs, setLogs] = useState<StructuredLog[]>([]);

  // Modals
  const [isQuickTradeOpen, setIsQuickTradeOpen] = useState(false);
  const [isKillSwitchModalOpen, setIsKillSwitchModalOpen] = useState(false);
  const [isDocsModalOpen, setIsDocsModalOpen] = useState(false);

  // Data Fetching
  const fetchDashboardData = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard');
      const json = await res.json();
      if (json.success) {
        setDashboardData(json.data);
        setPositions(json.data.openPositions || []);
      }
    } catch (e) {
      console.error('Error fetching dashboard data:', e);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch('/api/orders?limit=100');
      const json = await res.json();
      if (json.success) setOrders(json.data);
    } catch (e) {
      console.error('Error fetching orders:', e);
    }
  }, []);

  const fetchSignals = useCallback(async () => {
    try {
      const res = await fetch('/api/signals?limit=100');
      const json = await res.json();
      if (json.success) setSignals(json.data);
    } catch (e) {
      console.error('Error fetching signals:', e);
    }
  }, []);

  const fetchStrategies = useCallback(async () => {
    try {
      const res = await fetch('/api/strategies');
      const json = await res.json();
      if (json.success) setStrategies(json.data);
    } catch (e) {
      console.error('Error fetching strategies:', e);
    }
  }, []);

  const fetchJournal = useCallback(async () => {
    try {
      const res = await fetch('/api/journal');
      const json = await res.json();
      if (json.success) setJournal(json.data);
    } catch (e) {
      console.error('Error fetching journal:', e);
    }
  }, []);

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await fetch('/api/analytics');
      const json = await res.json();
      if (json.success) setAnalytics(json.data);
    } catch (e) {
      console.error('Error fetching analytics:', e);
    }
  }, []);

  const fetchRiskConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/risk');
      const json = await res.json();
      if (json.success) setRiskConfig(json.data.config);
    } catch (e) {
      console.error('Error fetching risk config:', e);
    }
  }, []);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings');
      const json = await res.json();
      if (json.success) setSettings(json.data);
    } catch (e) {
      console.error('Error fetching settings:', e);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch('/api/logs?limit=250');
      const json = await res.json();
      if (json.success) setLogs(json.data);
    } catch (e) {
      console.error('Error fetching logs:', e);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      fetchDashboardData(),
      fetchOrders(),
      fetchSignals(),
      fetchStrategies(),
      fetchJournal(),
      fetchAnalytics(),
      fetchRiskConfig(),
      fetchSettings(),
      fetchLogs(),
    ]);
  }, [
    fetchDashboardData,
    fetchOrders,
    fetchSignals,
    fetchStrategies,
    fetchJournal,
    fetchAnalytics,
    fetchRiskConfig,
    fetchSettings,
    fetchLogs,
  ]);

  // Initial Load & Heartbeat Polling
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      if (mounted) {
        await refreshAll();
      }
    };
    init();
    const interval = setInterval(() => {
      fetchDashboardData();
    }, 4000); // 4s telemetry heartbeat
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [refreshAll, fetchDashboardData]);

  // Actions
  const handleToggleAlgo = async () => {
    if (!settings) return;
    const nextState = !settings.isAlgoRunning;
    try {
      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAlgoRunning: nextState }),
      });
      fetchSettings();
      fetchDashboardData();
      fetchLogs();
    } catch (e) {
      console.error('Error toggling algo:', e);
    }
  };

  const handleQuickOrder = async (data: {
    symbol: string;
    exchange: string;
    side: OrderSide;
    price: number;
    stopLoss?: number;
    target?: number;
    quantity?: number;
  }) => {
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      await refreshAll();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  };

  const handleClosePosition = async (positionId: string, options?: { quantityToClose?: number; reason?: string }) => {
    try {
      await fetch('/api/positions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CLOSE',
          positionId,
          quantityToClose: options?.quantityToClose,
          reason: options?.reason,
        }),
      });
      await refreshAll();
    } catch (e) {
      console.error('Error closing position:', e);
    }
  };

  const handleUpdateRiskLevels = async (positionId: string, stopLoss?: number, target?: number) => {
    try {
      await fetch('/api/positions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_RISK',
          positionId,
          stopLoss,
          target,
        }),
      });
      await fetchDashboardData();
    } catch (e) {
      console.error('Error updating risk levels:', e);
    }
  };

  const handleSimulateTick = async (symbol: string, newPrice: number) => {
    try {
      await fetch('/api/positions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SIMULATE_TICK',
          symbol,
          newPrice,
        }),
      });
      await fetchDashboardData();
      await fetchLogs();
    } catch (e) {
      console.error('Error simulating tick:', e);
    }
  };

  const handleSendTestSignal = async (data: any) => {
    try {
      const res = await fetch('/api/signals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      await refreshAll();
      return json;
    } catch (err: any) {
      return { success: false, rejectionReason: err.message };
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      const res = await fetch(`/api/orders?orderId=${orderId}`, { method: 'DELETE' });
      const json = await res.json();
      await fetchOrders();
      await fetchDashboardData();
      await fetchLogs();
      return json;
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  };

  const handleToggleStrategy = async (strategyId: string, isEnabled: boolean) => {
    try {
      await fetch('/api/strategies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'TOGGLE_ENABLED', strategyId, isEnabled }),
      });
      await fetchStrategies();
      await fetchLogs();
    } catch (e) {
      console.error('Error toggling strategy:', e);
    }
  };

  const handleRunBacktest = async (strategyId: string, symbol: string, initialCapital?: number): Promise<BacktestResult> => {
    const res = await fetch('/api/strategies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'BACKTEST', strategyId, symbol, initialCapital }),
    });
    const json = await res.json();
    return json.data;
  };

  const handleUpdateTradeNotes = async (tradeId: string, notes?: string, tags?: string[]) => {
    try {
      await fetch('/api/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tradeId, notes, tags }),
      });
      await fetchJournal();
      await fetchAnalytics();
    } catch (e) {
      console.error('Error updating trade notes:', e);
    }
  };

  const handleUpdateRiskConfig = async (updated: Partial<RiskConfig>) => {
    try {
      await fetch('/api/risk', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      await fetchRiskConfig();
      await fetchDashboardData();
      await fetchLogs();
    } catch (e) {
      console.error('Error updating risk config:', e);
    }
  };

  const handleUpdateSettings = async (updated: Partial<SystemSettings>) => {
    try {
      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      await fetchSettings();
      await fetchDashboardData();
      await fetchLogs();
    } catch (e) {
      console.error('Error updating settings:', e);
    }
  };

  const handleSwitchMode = async (mode: TradingMode, confirmationKey?: string) => {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'SET_MODE', mode, confirmationKey }),
      });
      const json = await res.json();
      await fetchSettings();
      await fetchDashboardData();
      await fetchLogs();
      return json;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  };

  const handleTriggerKillSwitch = async (reason: string, closePositions: boolean, cancelPendingOrders: boolean) => {
    await fetch('/api/killswitch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'TRIGGER',
        reason,
        closePositions,
        cancelPendingOrders,
      }),
    });
    await refreshAll();
  };

  const handleResetKillSwitch = async (confirmationKey: string) => {
    const res = await fetch('/api/killswitch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'RESET', confirmationKey }),
    });
    const json = await res.json();
    await refreshAll();
    return json.success;
  };

  const handleRunTestSuite = async () => {
    const res = await fetch('/api/test-suite', { method: 'POST' });
    const json = await res.json();
    await fetchLogs();
    return json.data;
  };

  const handleTestDhanConnection = async () => {
    const res = await fetch('/api/dhan/health');
    const json = await res.json();
    return json.data;
  };

  const handleClearLogs = async () => {
    await fetch('/api/logs', { method: 'DELETE' });
    await fetchLogs();
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-white flex flex-col selection:bg-emerald-900 selection:text-white font-mono antialiased">
      {/* Navigation Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isAlgoRunning={settings?.isAlgoRunning ?? true}
        tradingMode={settings?.tradingMode || 'PAPER'}
        isKillSwitchActive={dashboardData?.isKillSwitchActive || false}
        onToggleAlgo={handleToggleAlgo}
        onOpenKillSwitch={() => setIsKillSwitchModalOpen(true)}
        onOpenQuickTrade={() => setIsQuickTradeOpen(true)}
        onOpenDocs={() => setIsDocsModalOpen(true)}
        dhanStatus={settings?.dhanClientId ? 'CONFIGURED' : 'MOCK_PAPER'}
      />

      {/* Main Tab Views Canvas */}
      <main className="flex-1 w-full px-3 py-3 overflow-x-hidden">
        {activeTab === 'dashboard' && (
          <DashboardView
            data={dashboardData}
            onOpenQuickTrade={() => setIsQuickTradeOpen(true)}
            onClosePosition={(posId) => handleClosePosition(posId)}
            onSimulateTick={handleSimulateTick}
            onRefresh={refreshAll}
            onSelectTab={setActiveTab}
          />
        )}

        {activeTab === 'positions' && (
          <PositionsView
            positions={positions}
            onClosePosition={handleClosePosition}
            onUpdateRiskLevels={handleUpdateRiskLevels}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView orders={orders} onCancelOrder={handleCancelOrder} />
        )}

        {activeTab === 'signals' && (
          <SignalsView signals={signals} onSendTestSignal={handleSendTestSignal} />
        )}

        {activeTab === 'strategies' && (
          <StrategiesView
            strategies={strategies}
            onToggleStrategy={handleToggleStrategy}
            onRunBacktest={handleRunBacktest}
          />
        )}

        {activeTab === 'journal' && (
          <JournalView journal={journal} onUpdateTradeNotes={handleUpdateTradeNotes} />
        )}

        {activeTab === 'analytics' && <AnalyticsView analytics={analytics} />}

        {activeTab === 'risk' && riskConfig && (
          <RiskView riskConfig={riskConfig} onUpdateRiskConfig={handleUpdateRiskConfig} />
        )}

        {activeTab === 'settings' && settings && (
          <SettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onSwitchMode={handleSwitchMode}
            onTestDhanConnection={handleTestDhanConnection}
          />
        )}

        {activeTab === 'logs' && (
          <LogsView logs={logs} onRefreshLogs={fetchLogs} onClearLogs={handleClearLogs} />
        )}

        {activeTab === 'testing' && <TestSuiteView onRunTestSuite={handleRunTestSuite} />}
      </main>

      {/* Modal Dialogs */}
      <QuickTradeModal
        isOpen={isQuickTradeOpen}
        onClose={() => setIsQuickTradeOpen(false)}
        onSubmitOrder={handleQuickOrder}
      />

      <EmergencyKillModal
        isOpen={isKillSwitchModalOpen}
        onClose={() => setIsKillSwitchModalOpen(false)}
        isKillSwitchActive={dashboardData?.isKillSwitchActive || false}
        killSwitchReason={dashboardData?.killSwitchReason}
        onTriggerKillSwitch={handleTriggerKillSwitch}
        onResetKillSwitch={handleResetKillSwitch}
      />

      <DocumentationModal
        isOpen={isDocsModalOpen}
        onClose={() => setIsDocsModalOpen(false)}
      />
    </div>
  );
}
