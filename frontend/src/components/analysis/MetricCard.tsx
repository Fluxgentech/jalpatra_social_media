import React from 'react';
import type { MetricCardProps } from '../../types';

const statusColors = {
  good: { border: 'border-green-500', bg: 'bg-green-500/10', text: 'text-green-400', dot: 'bg-green-400' },
  moderate: { border: 'border-amber-500', bg: 'bg-amber-500/10', text: 'text-amber-400', dot: 'bg-amber-400' },
  poor: { border: 'border-orange-500', bg: 'bg-orange-500/10', text: 'text-orange-400', dot: 'bg-orange-400' },
  critical: { border: 'border-red-500', bg: 'bg-red-500/10', text: 'text-red-400', dot: 'bg-red-400' },
  neutral: { border: 'border-slate-600', bg: 'bg-slate-700/30', text: 'text-slate-300', dot: 'bg-slate-400' },
};

const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  unit,
  status,
  description,
  icon,
  change,
}) => {
  const colors = statusColors[status];

  return (
    <div
      className={`metric-card rounded-xl border ${colors.border} ${colors.bg} p-4 flex flex-col gap-2`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</span>
        {icon && <span className="text-lg">{icon}</span>}
        <span className={`w-2 h-2 rounded-full ${colors.dot}`} />
      </div>
      <div className="flex items-end gap-1">
        <span className={`text-2xl font-bold ${colors.text}`}>
          {typeof value === 'number' ? value.toFixed(2) : value}
        </span>
        {unit && <span className="text-sm text-slate-400 mb-0.5">{unit}</span>}
      </div>
      {description && (
        <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
      )}
      {change !== undefined && (
        <div className={`text-xs flex items-center gap-1 ${change < 0 ? 'text-red-400' : 'text-green-400'}`}>
          <span>{change < 0 ? '▼' : '▲'}</span>
          <span>{Math.abs(change).toFixed(1)}% vs last period</span>
        </div>
      )}
    </div>
  );
};

export default MetricCard;
