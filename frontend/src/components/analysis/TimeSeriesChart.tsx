import React, { useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { useLakeStore } from '../../store/useLakeStore';

type ChartMode = 'ndwi' | 'turbidity';

interface TooltipPayload {
  color: string;
  name: string;
  value: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg p-3 text-sm shadow-xl">
      <p className="text-slate-300 font-medium mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: <span className="font-semibold">{typeof p.value === 'number' ? p.value.toFixed(4) : p.value}</span>
          {p.name === 'Turbidity' ? ' index' : ''}
        </p>
      ))}
    </div>
  );
};

const TimeSeriesChart: React.FC = () => {
  const { timeSeries, loading, selectedDate } = useLakeStore();
  const [mode, setMode] = useState<ChartMode>('ndwi');

  if (loading && timeSeries.length === 0) {
    return <div className="skeleton h-48 rounded-xl" />;
  }

  if (timeSeries.length === 0) {
    return (
      <div className="bg-slate-800/50 rounded-xl p-6 text-center text-slate-400 border border-slate-700">
        <p>No time series data available.</p>
      </div>
    );
  }

  // Format: "Jan 24" from "2024-01-01"
  const formatDate = (d: string) => {
    const parts = d.split('-');
    if (parts.length < 2) return d;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[parseInt(parts[1], 10) - 1] ?? parts[1];
    return `${month} ${parts[0].slice(2)}`;
  };

  const chartData = timeSeries.map((d) => ({
    date: formatDate(d.date),
    rawDate: d.date,
    ndwi: d.ndwi_mean,
    turbidity: d.turbidity_mean,
    cloud_cover: d.cloud_cover,
  }));

  // Find index of selected date for reference line
  const selectedIdx = selectedDate
    ? chartData.findIndex((d) => d.rawDate === selectedDate || d.rawDate.startsWith(selectedDate.slice(0, 7)))
    : -1;
  const selectedDateLabel = selectedIdx >= 0 ? chartData[selectedIdx].date : null;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          Water Health Trend
        </h2>
        <div className="flex bg-slate-800 rounded-lg p-0.5 gap-0.5">
          <button
            onClick={() => setMode('ndwi')}
            className={`text-xs px-3 py-1 rounded-md transition-all ${
              mode === 'ndwi' ? 'bg-sky-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            NDWI
          </button>
          <button
            onClick={() => setMode('turbidity')}
            className={`text-xs px-3 py-1 rounded-md transition-all ${
              mode === 'turbidity' ? 'bg-amber-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Turbidity
          </button>
        </div>
      </div>

      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="ndwiGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="turbidityGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis
              dataKey="date"
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: '#334155' }}
            />
            <YAxis
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: '#334155' }}
              domain={mode === 'ndwi' ? [-0.1, 0.6] : [0, 0.2]}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8', paddingTop: '8px' }} />
            {/* Highlight selected date */}
            {selectedDateLabel && (
              <ReferenceLine
                x={selectedDateLabel}
                stroke="#f8fafc"
                strokeDasharray="3 3"
                strokeOpacity={0.5}
              />
            )}
            {mode === 'ndwi' ? (
              <>
                <ReferenceLine
                  y={0.3}
                  stroke="#22c55e"
                  strokeDasharray="4 4"
                  label={{ value: 'Healthy', fill: '#22c55e', fontSize: 10, position: 'insideRight' }}
                />
                <Area
                  type="monotone"
                  dataKey="ndwi"
                  name="NDWI"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  fill="url(#ndwiGradient)"
                  dot={{ r: 3, fill: '#0ea5e9', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#0ea5e9' }}
                />
              </>
            ) : (
              <>
                <ReferenceLine
                  y={0.07}
                  stroke="#ef4444"
                  strokeDasharray="4 4"
                  label={{ value: 'Threshold', fill: '#ef4444', fontSize: 10, position: 'insideRight' }}
                />
                <Area
                  type="monotone"
                  dataKey="turbidity"
                  name="Turbidity"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fill="url(#turbidityGradient)"
                  dot={{ r: 3, fill: '#f59e0b', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#f59e0b' }}
                />
              </>
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default TimeSeriesChart;
