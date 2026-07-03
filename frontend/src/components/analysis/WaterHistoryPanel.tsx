/**
 * WaterHistoryPanel — shows 5-year water body history charts.
 * Displays area over time, weed coverage, turbidity, and silt trends.
 */

import React, { useState } from 'react';
import {
  AreaChart,
  Area,
  ComposedChart,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type { WaterHistoryData } from '../../types';

interface WaterHistoryPanelProps {
  data: WaterHistoryData;
}

type ActiveTab = 'area' | 'quality' | 'vegetation';

const TAB_LABELS: Record<ActiveTab, string> = {
  area: 'Water Area',
  quality: 'Water Quality',
  vegetation: 'Vegetation / Weeds',
};

function TrendBadge({ trend }: { trend: string }) {
  const cfg: Record<string, { color: string; icon: string }> = {
    improving: { color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30', icon: '▲' },
    degrading: { color: 'text-red-400 bg-red-400/10 border-red-400/30', icon: '▼' },
    stable: { color: 'text-amber-400 bg-amber-400/10 border-amber-400/30', icon: '►' },
  };
  const c = cfg[trend] ?? cfg.stable;
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${c.color}`}>
      {c.icon} {trend.charAt(0).toUpperCase() + trend.slice(1)}
    </span>
  );
}

const WaterHistoryPanel: React.FC<WaterHistoryPanelProps> = ({ data }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('area');
  const { monthly_data, summary } = data;

  // Downsample for chart performance — show every Nth month if too many
  const chartData = monthly_data.length > 60
    ? monthly_data.filter((_, i) => i % Math.ceil(monthly_data.length / 60) === 0)
    : monthly_data;

  const cloudyMonthCount = monthly_data.filter((m) => m.low_confidence).length;
  const icesat2MonthCount = monthly_data.filter((m) => m.elev_source === 'icesat2').length;

  // Format date labels for x-axis
  const formatDate = (dateStr: string) => {
    const [year, month] = dateStr.split('-');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${monthNames[parseInt(month, 10) - 1]} '${year.slice(2)}`;
  };

  const tickFormatter = (v: string) => formatDate(v);

  // Custom dot renderer — amber for cloudy months, blue ring for ICESat-2 months
  const renderAreaDot = (props: any) => {
    const { cx, cy, payload } = props;
    if (payload?.elev_source === 'icesat2') {
      return (
        <circle
          key={`dot-${cx}-${cy}`}
          cx={cx} cy={cy} r={4}
          fill="#0ea5e9" fillOpacity={0.9}
          stroke="#0369a1" strokeWidth={1.5}
        />
      );
    }
    if (payload?.low_confidence) {
      return (
        <circle
          key={`dot-${cx}-${cy}`}
          cx={cx} cy={cy} r={3}
          fill="#f59e0b" fillOpacity={0.7}
          stroke="#78350f" strokeWidth={1}
        />
      );
    }
    return <g key={`dot-${cx}-${cy}`} />;
  };

  return (
    <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-slate-200">Water History (5 Years)</h3>
          <TrendBadge trend={summary.trend} />
        </div>
        {icesat2MonthCount > 0 && (
          <div className="flex items-center gap-1.5 text-[10px] text-sky-400 bg-sky-400/10 border border-sky-400/25 rounded-lg px-2.5 py-1.5 mb-2">
            <span>🛰</span>
            <span>
              <span className="font-semibold">{icesat2MonthCount} month{icesat2MonthCount > 1 ? 's' : ''}</span> with ICESat-2 measured water level — volume calculated from actual elevation
            </span>
          </div>
        )}
        {cloudyMonthCount > 0 && (
          <div className="flex items-center gap-1.5 text-[10px] text-amber-400 bg-amber-400/10 border border-amber-400/25 rounded-lg px-2.5 py-1.5 mb-2">
            <span>&#9729;</span>
            <span>
              <span className="font-semibold">{cloudyMonthCount} month{cloudyMonthCount > 1 ? 's' : ''}</span> with &gt;40% cloud cover — area &amp; volume estimates may be understated
            </span>
          </div>
        )}
        {/* Summary stats */}
        <div className="grid grid-cols-3 gap-2 mt-2">
          <div className="bg-slate-800/60 rounded-lg px-3 py-2">
            <p className="text-[10px] text-slate-500 mb-0.5">Max Area</p>
            <p className="text-sm font-semibold text-sky-400">{summary.max_area_km2.toFixed(2)} km²</p>
          </div>
          <div className="bg-slate-800/60 rounded-lg px-3 py-2">
            <p className="text-[10px] text-slate-500 mb-0.5">Min Area</p>
            <p className="text-sm font-semibold text-amber-400">{summary.min_area_km2.toFixed(2)} km²</p>
          </div>
          <div className="bg-slate-800/60 rounded-lg px-3 py-2">
            <p className="text-[10px] text-slate-500 mb-0.5">Area Change</p>
            <p className={`text-sm font-semibold ${summary.area_change_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {summary.area_change_pct >= 0 ? '+' : ''}{summary.area_change_pct.toFixed(1)}%
            </p>
          </div>
        </div>
        {/* Volume summary — only shown when base_volume_mcm was provided */}
        {(summary.max_volume_mcm != null || summary.min_volume_mcm != null) && (
          <div className="grid grid-cols-2 gap-2 mt-2">
            <div className="bg-slate-800/60 rounded-lg px-3 py-2">
              <p className="text-[10px] text-slate-500 mb-0.5">Max Volume</p>
              <p className="text-sm font-semibold text-cyan-400">
                {summary.max_volume_mcm != null ? `${summary.max_volume_mcm.toFixed(3)} MCM` : '—'}
              </p>
            </div>
            <div className="bg-slate-800/60 rounded-lg px-3 py-2">
              <p className="text-[10px] text-slate-500 mb-0.5">Min Volume</p>
              <p className="text-sm font-semibold text-orange-400">
                {summary.min_volume_mcm != null ? `${summary.min_volume_mcm.toFixed(3)} MCM` : '—'}
              </p>
            </div>
          </div>
        )}
        {summary.avg_weed_coverage_pct > 0 && (
          <div className="mt-2 bg-slate-800/60 rounded-lg px-3 py-2">
            <p className="text-[10px] text-slate-500">Avg. Weed / Vegetation Coverage</p>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 bg-slate-700 rounded-full h-1.5">
                <div
                  className="bg-emerald-500 h-1.5 rounded-full"
                  style={{ width: `${Math.min(100, summary.avg_weed_coverage_pct)}%` }}
                />
              </div>
              <span className="text-xs text-emerald-400 font-medium">
                {summary.avg_weed_coverage_pct.toFixed(1)}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Tab buttons */}
      <div className="flex border-b border-slate-800">
        {(Object.keys(TAB_LABELS) as ActiveTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 text-xs py-2 font-medium transition-colors ${
              activeTab === tab
                ? 'text-sky-400 border-b-2 border-sky-400 bg-slate-800/40'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            {TAB_LABELS[tab]}
          </button>
        ))}
      </div>

      {/* Charts */}
      <div className="p-4">
        {activeTab === 'area' && (() => {
          const hasVolume = chartData.some((d) => d.volume_mcm != null && d.volume_mcm > 0);
          return (
            <div>
              <p className="text-[10px] text-slate-500 mb-2">
                Monthly water surface area (km²){hasVolume ? ' · Volume (MCM)' : ''}
              </p>
              <ResponsiveContainer width="100%" height={180}>
                <ComposedChart data={chartData} margin={{ top: 4, right: hasVolume ? 8 : 4, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="waterAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={tickFormatter}
                    tick={{ fontSize: 9, fill: '#64748b' }}
                    interval={Math.ceil(chartData.length / 8)}
                  />
                  {/* Left Y axis — area */}
                  <YAxis
                    yAxisId="area"
                    tick={{ fontSize: 9, fill: '#64748b' }}
                    domain={['auto', 'auto']}
                  />
                  {/* Right Y axis — volume (only rendered when data exists) */}
                  {hasVolume && (
                    <YAxis
                      yAxisId="vol"
                      orientation="right"
                      tick={{ fontSize: 9, fill: '#f59e0b' }}
                      domain={['auto', 'auto']}
                      tickFormatter={(v: number) => v.toFixed(2)}
                    />
                  )}
                  <Tooltip
                    contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, fontSize: 11 }}
                    labelFormatter={(label) => {
                      const entry = chartData.find((d) => d.date === label);
                      const parts: string[] = [formatDate(label)];
                      if (entry?.elev_source === 'icesat2' && entry.water_surface_elev_m != null) {
                        parts.push(`🛰 ${entry.water_surface_elev_m.toFixed(2)} m ASL`);
                      }
                      if (entry?.cloud_cover_pct != null) {
                        parts.push(`☁ ${entry.cloud_cover_pct.toFixed(0)}%${entry.low_confidence ? ' ⚠' : ''}`);
                      }
                      return parts.join('  ·  ');
                    }}
                    formatter={(v: number, name: string) => {
                      if (name === 'volume_mcm') return [`${v.toFixed(3)} MCM`, 'Volume'];
                      return [`${v.toFixed(3)} km²`, 'Water Area'];
                    }}
                  />
                  {hasVolume && (
                    <Legend
                      wrapperStyle={{ fontSize: 10, paddingTop: 4 }}
                      formatter={(v) => (
                        <span style={{ color: v === 'volume_mcm' ? '#f59e0b' : '#38bdf8' }}>
                          {v === 'volume_mcm' ? 'Volume (MCM)' : 'Area (km²)'}
                        </span>
                      )}
                    />
                  )}
                  <Area
                    yAxisId="area"
                    type="monotone"
                    dataKey="water_area_km2"
                    stroke="#38bdf8"
                    strokeWidth={1.5}
                    fill="url(#waterAreaGrad)"
                    dot={renderAreaDot}
                    activeDot={{ r: 4 }}
                  />
                  {hasVolume && (
                    <Line
                      yAxisId="vol"
                      type="monotone"
                      dataKey="volume_mcm"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-1 mt-2">
                {icesat2MonthCount > 0 && (
                  <div className="flex items-center gap-1.5 text-[10px] text-sky-400/80">
                    <svg width="10" height="10" viewBox="0 0 10 10">
                      <circle cx="5" cy="5" r="4" fill="#0ea5e9" fillOpacity={0.9} stroke="#0369a1" strokeWidth="1.5" />
                    </svg>
                    <span>Blue dots = ICESat-2 measured elevation (most accurate volume)</span>
                  </div>
                )}
                {cloudyMonthCount > 0 && (
                  <div className="flex items-center gap-1.5 text-[10px] text-amber-400/80">
                    <svg width="10" height="10" viewBox="0 0 10 10">
                      <circle cx="5" cy="5" r="4" fill="#f59e0b" fillOpacity={0.7} stroke="#78350f" strokeWidth="1" />
                    </svg>
                    <span>Amber dots = &gt;40% cloud cover (area &amp; volume may be understated)</span>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {activeTab === 'quality' && (
          <div>
            <p className="text-[10px] text-slate-500 mb-2">Water quality indices over time</p>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={chartData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="date"
                  tickFormatter={tickFormatter}
                  tick={{ fontSize: 9, fill: '#64748b' }}
                  interval={Math.ceil(chartData.length / 8)}
                />
                <YAxis tick={{ fontSize: 9, fill: '#64748b' }} domain={[0, 'auto']} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, fontSize: 11 }}
                  labelFormatter={formatDate}
                />
                <Legend
                  wrapperStyle={{ fontSize: 10, paddingTop: 4 }}
                  formatter={(v) => <span style={{ color: '#94a3b8' }}>{v}</span>}
                />
                <Line type="monotone" dataKey="turbidity_mean" name="Turbidity" stroke="#f59e0b" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="clarity_index" name="Clarity" stroke="#22d3ee" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="silt_index" name="Silt (TSS)" stroke="#fb923c" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="ndwi_mean" name="NDWI" stroke="#38bdf8" strokeWidth={1.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
            <div className="mt-2 flex gap-3 text-[10px] text-slate-500">
              <span>Turbidity: lower is better</span>
              <span className="text-slate-600">|</span>
              <span>Clarity: higher is better</span>
            </div>
          </div>
        )}

        {activeTab === 'vegetation' && (
          <div>
            <p className="text-[10px] text-slate-500 mb-2">NDVI over water pixels — weed / vegetation proxy</p>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="ndviGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4ade80" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#4ade80" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="date"
                  tickFormatter={tickFormatter}
                  tick={{ fontSize: 9, fill: '#64748b' }}
                  interval={Math.ceil(chartData.length / 8)}
                />
                <YAxis tick={{ fontSize: 9, fill: '#64748b' }} domain={[0, 'auto']} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, fontSize: 11 }}
                  labelFormatter={formatDate}
                  formatter={(v: number) => [v.toFixed(3), 'NDVI (weed index)']}
                />
                <Area
                  type="monotone"
                  dataKey="ndvi_mean"
                  name="NDVI"
                  stroke="#4ade80"
                  strokeWidth={1.5}
                  fill="url(#ndviGrad)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
            <div className="mt-2 text-[10px] text-slate-500">
              High NDVI over water pixels indicates dense weed / macrophyte growth
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WaterHistoryPanel;
