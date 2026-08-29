'use client';

import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  badge?: string;
  badgeColor?: 'emerald' | 'rose' | 'amber' | 'blue' | 'zinc';
  icon?: React.ReactNode;
  highlight?: boolean;
}

export function MetricCard({
  title,
  value,
  subtitle,
  trend,
  trendValue,
  badge,
  badgeColor = 'zinc',
  icon,
  highlight,
}: MetricCardProps) {
  const badgeClasses = {
    emerald: 'bg-emerald-950/50 text-emerald-400 border-emerald-500/50',
    rose: 'bg-red-950/50 text-red-400 border-red-500/50',
    amber: 'bg-amber-950/50 text-amber-400 border-amber-500/50',
    blue: 'bg-blue-900/30 text-blue-400 border-blue-500/50',
    zinc: 'bg-[#1a1a1c] text-[#94A3B8] border-[#1F2937]',
  }[badgeColor];

  return (
    <div
      className={`p-3.5 border transition-all ${
        highlight
          ? 'bg-[#111113] border-emerald-500/40 shadow-sm'
          : 'bg-[#111113] border-[#1F2937] hover:border-[#374151]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <p className="text-[10px] text-[#64748B] uppercase font-bold tracking-wider truncate">{title}</p>
        <div className="flex items-center gap-1.5">
          {badge && (
            <span className={`text-[9px] uppercase font-mono px-1.5 py-0.5 font-bold border ${badgeClasses}`}>
              {badge}
            </span>
          )}
          {icon && <div className="text-[#64748B] scale-90">{icon}</div>}
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xl font-mono font-bold tracking-tight text-white">{value}</p>
        {trend && (
          <div className="flex items-center gap-1 text-[11px] font-mono font-semibold">
            {trend === 'up' && <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />}
            {trend === 'down' && <TrendingDown className="w-3.5 h-3.5 text-red-400" />}
            {trend === 'neutral' && <Minus className="w-3.5 h-3.5 text-[#64748B]" />}
            {trendValue && (
              <span
                className={
                  trend === 'up'
                    ? 'text-emerald-400'
                    : trend === 'down'
                    ? 'text-red-400'
                    : 'text-[#64748B]'
                }
              >
                {trendValue}
              </span>
            )}
          </div>
        )}
      </div>

      {subtitle && <p className="text-[10px] text-[#64748B] font-mono mt-1 truncate">{subtitle}</p>}
    </div>
  );
}

