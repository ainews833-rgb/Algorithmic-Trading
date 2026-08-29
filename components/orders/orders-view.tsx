'use client';

import React, { useState } from 'react';
import { Order, OrderStatus } from '@/lib/types/trading';
import { Clock, Info, X, CheckCircle2, AlertCircle, Ban } from 'lucide-react';

interface OrdersViewProps {
  orders: Order[];
  onCancelOrder: (orderId: string) => Promise<{ success: boolean; message: string }>;
}

export function OrdersView({ orders, onCancelOrder }: OrdersViewProps) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filteredOrders = orders.filter((o) => {
    if (statusFilter === 'ALL') return true;
    return o.status === statusFilter;
  });

  const getStatusBadge = (status: OrderStatus) => {
    const map: Record<OrderStatus, { bg: string; text: string; border: string }> = {
      FILLED: { bg: 'bg-emerald-950/60', text: 'text-emerald-400', border: 'border-emerald-500/50' },
      REJECTED: { bg: 'bg-red-950/60', text: 'text-red-400', border: 'border-red-500/50' },
      CANCELLED: { bg: 'bg-[#1a1a1c]', text: 'text-[#64748B]', border: 'border-[#1F2937]' },
      ORDER_SENT: { bg: 'bg-blue-950/60', text: 'text-blue-400', border: 'border-blue-500/50' },
      ORDER_ACKNOWLEDGED: { bg: 'bg-blue-950/60', text: 'text-blue-400', border: 'border-blue-500/50' },
      ORDER_PENDING: { bg: 'bg-amber-950/60', text: 'text-amber-400', border: 'border-amber-500/50' },
      PARTIALLY_FILLED: { bg: 'bg-teal-950/60', text: 'text-teal-400', border: 'border-teal-500/50' },
      RISK_CHECK: { bg: 'bg-purple-950/60', text: 'text-purple-400', border: 'border-purple-500/50' },
      VALIDATING: { bg: 'bg-[#1a1a1c]', text: 'text-[#94A3B8]', border: 'border-[#1F2937]' },
      SIGNAL_RECEIVED: { bg: 'bg-[#1a1a1c]', text: 'text-[#94A3B8]', border: 'border-[#1F2937]' },
    };
    const c = map[status] || { bg: 'bg-[#1a1a1c]', text: 'text-[#94A3B8]', border: 'border-[#1F2937]' };
    return (
      <span className={`px-1.5 py-0.5 text-[9px] uppercase font-bold font-mono border ${c.bg} ${c.text} ${c.border}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-4 font-mono select-none">
      {/* Top Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111113] border border-[#1F2937] p-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-white">Order Management Book</h2>
          <span className="text-[10px] text-[#64748B]">({filteredOrders.length} records)</span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[10px] text-[#64748B] uppercase font-bold">Filter Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#0A0A0B] border border-[#1F2937] rounded-none px-2.5 py-1 text-xs text-white font-mono focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="FILLED">FILLED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="ORDER_PENDING">PENDING</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-[#111113] border border-[#1F2937] overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-[#64748B] text-xs">
            No orders match filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#1a1a1c] border-b border-[#1F2937] text-[#64748B] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3 font-bold">Timestamp</th>
                  <th className="p-3 font-bold">Order ID</th>
                  <th className="p-3 font-bold">Symbol</th>
                  <th className="p-3 font-bold">Side</th>
                  <th className="p-3 font-bold">Qty</th>
                  <th className="p-3 font-bold">Price</th>
                  <th className="p-3 font-bold">Status</th>
                  <th className="p-3 font-bold">Mode</th>
                  <th className="p-3 font-bold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70 text-xs">
                {filteredOrders.map((ord) => (
                  <tr key={ord.orderId} className="hover:bg-[#1a1a1c]/60 transition-colors">
                    <td className="p-3 text-[#64748B] text-[10px]">
                      {new Date(ord.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="p-3 text-[#94A3B8] font-medium">
                      <div className="text-white">{ord.orderId}</div>
                      {ord.brokerOrderId && (
                        <div className="text-[10px] text-[#64748B]">Broker: {ord.brokerOrderId}</div>
                      )}
                    </td>
                    <td className="p-3 font-bold text-white">{ord.symbol}</td>
                    <td className="p-3">
                      <span
                        className={`font-bold ${
                          ord.side === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {ord.side}
                      </span>
                    </td>
                    <td className="p-3 text-white">
                      {ord.filledQuantity > 0 ? `${ord.filledQuantity}/` : ''}
                      {ord.quantity}
                    </td>
                    <td className="p-3 text-[#94A3B8]">
                      ₹{ord.price}
                      {ord.averageFillPrice && ord.averageFillPrice !== ord.price && (
                        <span className="text-[10px] text-[#64748B] block">Avg: ₹{ord.averageFillPrice}</span>
                      )}
                    </td>
                    <td className="p-3">{getStatusBadge(ord.status)}</td>
                    <td className="p-3">
                      <span className="text-[9px] font-bold text-[#94A3B8] bg-[#1a1a1c] border border-[#1F2937] px-1.5 py-0.5">
                        {ord.tradingMode}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => setSelectedOrder(ord)}
                        className="px-2 py-1 bg-[#1a1a1c] hover:bg-[#27272a] text-[#94A3B8] hover:text-white border border-[#1F2937] text-[10px] font-bold uppercase tracking-wider transition-colors inline-flex items-center gap-1"
                      >
                        <Info className="w-3 h-3" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail / State Machine Inspector Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#111113] border border-[#1F2937] max-w-lg w-full p-4 space-y-3 font-mono">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#1F2937]">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
                  <span>Order Audit Inspector</span>
                  {getStatusBadge(selectedOrder.status)}
                </h3>
                <p className="text-[10px] text-[#64748B] mt-0.5">{selectedOrder.orderId}</p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-[#64748B] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Core Details Grid */}
            <div className="grid grid-cols-2 gap-2 bg-[#0A0A0B] p-2.5 border border-[#1F2937] text-[11px]">
              <div>
                <span className="text-[#64748B]">Symbol:</span> <strong className="text-white">{selectedOrder.symbol}</strong>
              </div>
              <div>
                <span className="text-[#64748B]">Side / Type:</span>{' '}
                <strong className={selectedOrder.side === 'BUY' ? 'text-emerald-400' : 'text-red-400'}>
                  {selectedOrder.side} ({selectedOrder.orderType})
                </strong>
              </div>
              <div>
                <span className="text-[#64748B]">Quantity:</span> <span className="text-white">{selectedOrder.quantity}</span>
              </div>
              <div>
                <span className="text-[#64748B]">Limit Price:</span> <span className="text-white">₹{selectedOrder.price}</span>
              </div>
              <div>
                <span className="text-[#64748B]">Strategy:</span> <span className="text-white">{selectedOrder.strategyName}</span>
              </div>
              <div>
                <span className="text-[#64748B]">Trading Mode:</span> <span className="text-white">{selectedOrder.tradingMode}</span>
              </div>
              {selectedOrder.charges !== undefined && (
                <div>
                  <span className="text-[#64748B]">Est. Charges:</span> <span className="text-white">₹{selectedOrder.charges}</span>
                </div>
              )}
              {selectedOrder.rejectionReason && (
                <div className="col-span-2 text-red-400 pt-1">
                  <span className="font-bold">Rejection Cause:</span> {selectedOrder.rejectionReason}
                </div>
              )}
            </div>

            {/* Execution Lifecycle Audit Trail */}
            <div>
              <h4 className="text-[10px] font-bold text-[#64748B] mb-1.5 uppercase tracking-wider">
                State Machine Transition Audit
              </h4>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {selectedOrder.executionHistory.map((h, idx) => (
                  <div
                    key={idx}
                    className="p-2 bg-[#0A0A0B] border border-[#1F2937] text-[10px]"
                  >
                    <div className="flex items-center justify-between text-[#64748B] mb-0.5">
                      <span>
                        [{h.fromStatus}] &rarr; <strong className="text-white">[{h.toStatus}]</strong>
                      </span>
                      <span>{new Date(h.timestamp).toLocaleTimeString()}</span>
                    </div>
                    {h.message && <div className="text-[#94A3B8]">{h.message}</div>}
                  </div>
                ))}
              </div>
            </div>

            {/* Cancel Action if pending */}
            {selectedOrder.status !== 'FILLED' &&
              selectedOrder.status !== 'REJECTED' &&
              selectedOrder.status !== 'CANCELLED' && (
                <div className="pt-2">
                  <button
                    onClick={async () => {
                      await onCancelOrder(selectedOrder.orderId);
                      setSelectedOrder(null);
                    }}
                    className="w-full py-1.5 bg-red-950 hover:bg-red-900 text-red-400 border border-red-500/60 text-xs font-bold uppercase tracking-wider transition-colors"
                  >
                    Cancel This Order
                  </button>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
