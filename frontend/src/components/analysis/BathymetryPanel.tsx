import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { useLakeStore } from '../../store/useLakeStore';

const depthColors = ['#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#1d4ed8'];

interface TooltipPayload {
  value: number;
  name: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg p-2 text-xs shadow-xl">
      <p className="text-slate-300 font-medium">{label}</p>
      <p className="text-blue-400">{payload[0].value}% of area</p>
    </div>
  );
};

const BathymetryPanel: React.FC = () => {
  const { bathymetry, loading } = useLakeStore();

  if (loading && !bathymetry) {
    return <div className="skeleton h-40 rounded-xl" />;
  }

  if (!bathymetry) return null;

  return (
    <div>
      <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
        Bathymetry & Volume
      </h2>
      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
        {/* Summary stats */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="text-center">
            <p className="text-xs text-slate-400 mb-1">Max Depth</p>
            <p className="text-xl font-bold text-blue-400">{bathymetry.maxDepth}m</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-400 mb-1">Volume</p>
            <p className="text-xl font-bold text-sky-400">{bathymetry.volume} MCM</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-400 mb-1">Area</p>
            <p className="text-xl font-bold text-cyan-400">{bathymetry.area} km²</p>
          </div>
        </div>

        {/* Depth zone bar chart */}
        {bathymetry.depthZones && bathymetry.depthZones.length > 0 && (
          <div>
            <p className="text-xs text-slate-400 mb-2">Area Distribution by Depth</p>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart
                data={bathymetry.depthZones}
                margin={{ top: 0, right: 0, left: -25, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94a3b8', fontSize: 9 }}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 9 }}
                  tickLine={false}
                  axisLine={false}
                  unit="%"
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="percentage" radius={[3, 3, 0, 0]}>
                  {bathymetry.depthZones.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={depthColors[index % depthColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {bathymetry.date && (
          <p className="text-xs text-slate-500 mt-2 text-right">Survey: {bathymetry.date}</p>
        )}
      </div>
    </div>
  );
};

export default BathymetryPanel;
