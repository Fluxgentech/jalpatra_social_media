/**
 * ReportPages — shared light-theme A4 page components used by both
 * ReportPreview (live scrollable view) and LakeReport (PDF capture).
 */

import React from 'react';
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import type { CurrentMetrics, InsightsData, BathymetryData, WaterHistoryData, TerrainData } from '../../types';

// ── Shared props ──────────────────────────────────────────────────────────────

export interface ReportContentProps {
  lakeName: string;
  metrics: CurrentMetrics;
  insights: InsightsData;
  bathymetry: BathymetryData | null;
  waterHistory: WaterHistoryData | null;
  terrain: TerrainData | null;
  s2Date: string | null;
}

// ── Status helpers ────────────────────────────────────────────────────────────

function ndwiStatus(v: number) {
  if (v >= 0.3) return { label: 'Good', color: '#16a34a', bg: '#dcfce7' };
  if (v >= 0.1) return { label: 'Moderate', color: '#d97706', bg: '#fef9c3' };
  if (v >= 0.0) return { label: 'Poor', color: '#ea580c', bg: '#ffedd5' };
  return { label: 'Critical', color: '#dc2626', bg: '#fee2e2' };
}
function turbStatus(v: number) {
  if (v <= 0.04) return { label: 'Clear', color: '#16a34a', bg: '#dcfce7' };
  if (v <= 0.07) return { label: 'Moderate', color: '#d97706', bg: '#fef9c3' };
  if (v <= 0.10) return { label: 'Poor', color: '#ea580c', bg: '#ffedd5' };
  return { label: 'Critical', color: '#dc2626', bg: '#fee2e2' };
}
function bgaStatus(v: number) {
  if (v <= 0.06) return { label: 'Low', color: '#16a34a', bg: '#dcfce7' };
  if (v <= 0.10) return { label: 'Elevated', color: '#d97706', bg: '#fef9c3' };
  if (v <= 0.15) return { label: 'High', color: '#ea580c', bg: '#ffedd5' };
  return { label: 'Bloom Risk', color: '#dc2626', bg: '#fee2e2' };
}
function tssStatus(v: number) {
  if (v <= 0.04) return { label: 'Low', color: '#16a34a', bg: '#dcfce7' };
  if (v <= 0.07) return { label: 'Moderate', color: '#d97706', bg: '#fef9c3' };
  return { label: 'Elevated', color: '#ea580c', bg: '#ffedd5' };
}
function healthColors(s: InsightsData['health_status']) {
  return {
    good:     { border: '#16a34a', bg: '#f0fdf4', text: '#15803d', badge: '#dcfce7' },
    moderate: { border: '#d97706', bg: '#fffbeb', text: '#b45309', badge: '#fef9c3' },
    poor:     { border: '#ea580c', bg: '#fff7ed', text: '#c2410c', badge: '#ffedd5' },
    critical: { border: '#dc2626', bg: '#fef2f2', text: '#b91c1c', badge: '#fee2e2' },
  }[s] ?? { border: '#d97706', bg: '#fffbeb', text: '#b45309', badge: '#fef9c3' };
}

const DEPTH_COLORS = ['#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#1d4ed8'];

// ── Reusable sub-components ───────────────────────────────────────────────────

function ReportHeader({ lakeName, date }: { lakeName: string; date: string }) {
  return (
    <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)', borderRadius: 12, padding: '28px 32px', marginBottom: 24, color: '#fff' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 10, letterSpacing: 2, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 6 }}>AquaGen · Lake Health Report</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginBottom: 4 }}>{lakeName}</div>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>Generated {date}</div>
        </div>
        <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 10, padding: '10px 18px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.12)' }}>
          <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 2 }}>Powered by</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#7dd3fc' }}>Sentinel-2 + GEE</div>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 12, borderLeft: '3px solid #3b82f6', paddingLeft: 12 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{title}</div>
      {subtitle && <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>{subtitle}</div>}
    </div>
  );
}

function MetricChip({ label, value, unit, st }: { label: string; value: string; unit?: string; st: { label: string; color: string; bg: string } }) {
  return (
    <div style={{ background: '#fff', border: `1.5px solid ${st.color}33`, borderRadius: 10, padding: '10px 12px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontSize: 9, color: '#64748b', marginBottom: 3, fontWeight: 500 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
        {value}
        {unit && <span style={{ fontSize: 10, color: '#94a3b8', marginLeft: 3 }}>{unit}</span>}
      </div>
      <div style={{ marginTop: 5, display: 'inline-block', background: st.bg, color: st.color, borderRadius: 20, padding: '2px 7px', fontSize: 9, fontWeight: 600 }}>
        {st.label}
      </div>
    </div>
  );
}

function HealthBanner({ insights }: { insights: InsightsData }) {
  const c = healthColors(insights.health_status);
  return (
    <div style={{ background: c.bg, border: `1.5px solid ${c.border}44`, borderRadius: 10, padding: '14px 16px', marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <div style={{ background: c.badge, color: c.text, borderRadius: 20, padding: '2px 10px', fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>
          {insights.health_status}
        </div>
        <div style={{ fontSize: 12, fontWeight: 600, color: c.text }}>AI Health Assessment</div>
      </div>
      <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.6 }}>{insights.health}</div>
    </div>
  );
}

function InterventionsList({ items }: { items: string[] }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {items.map((item, i) => (
        <div key={i} style={{ display: 'flex', gap: 9, marginBottom: 6, padding: '7px 10px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
          <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#3b82f6', color: '#fff', fontSize: 9, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
            {i + 1}
          </div>
          <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.5 }}>{item}</div>
        </div>
      ))}
    </div>
  );
}

function StatBox({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div style={{ background: highlight ? '#eff6ff' : '#f8fafc', borderRadius: 8, padding: '10px 12px', border: `1px solid ${highlight ? '#bfdbfe' : '#e2e8f0'}`, textAlign: 'center' }}>
      <div style={{ fontSize: 9, color: '#64748b', marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 700, color: highlight ? '#1d4ed8' : '#1e293b' }}>{value}</div>
      {sub && <div style={{ fontSize: 9, color: '#94a3b8', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function Footer({ page, total }: { page: number; total: number }) {
  return (
    <div style={{ marginTop: 20, paddingTop: 10, borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ fontSize: 9, color: '#94a3b8' }}>AquaGen Lake Intelligence · Confidential</div>
      <div style={{ fontSize: 9, color: '#94a3b8' }}>Page {page} / {total}</div>
    </div>
  );
}

function AreaTrendChart({ data }: { data: { date: string; area: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={150}>
      <AreaChart data={data} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
        <defs>
          <linearGradient id="rptAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} interval={Math.floor(data.length / 6)} />
        <YAxis tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 10 }} formatter={(v: number) => [`${v.toFixed(2)} km²`, 'Area']} />
        <Area type="monotone" dataKey="area" stroke="#3b82f6" strokeWidth={2} fill="url(#rptAreaGrad)" dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function NdwiTurbChart({ data }: { data: { date: string; ndwi: number; turb: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={130}>
      <LineChart data={data} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} interval={Math.floor(data.length / 6)} />
        <YAxis tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 10 }} />
        <ReferenceLine y={0.3} stroke="#16a34a" strokeDasharray="4 2" strokeWidth={1} />
        <Line type="monotone" dataKey="ndwi" stroke="#3b82f6" strokeWidth={2} dot={false} name="NDWI" />
        <Line type="monotone" dataKey="turb" stroke="#f59e0b" strokeWidth={2} dot={false} name="Turbidity" />
      </LineChart>
    </ResponsiveContainer>
  );
}

function DepthZoneChart({ zones }: { zones: BathymetryData['depthZones'] }) {
  return (
    <ResponsiveContainer width="100%" height={110}>
      <BarChart data={zones} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="label" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} />
        <YAxis tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
        <Tooltip contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 10 }} formatter={(v: number) => [`${v}%`, 'Area']} />
        <Bar dataKey="percentage" radius={[4, 4, 0, 0]}>
          {zones.map((_, i) => <Cell key={i} fill={DEPTH_COLORS[i % DEPTH_COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ── Page style ────────────────────────────────────────────────────────────────

export const PAGE_STYLE: React.CSSProperties = {
  width: 794,
  minHeight: 1123,
  background: '#ffffff',
  padding: '36px 42px',
  fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif",
  color: '#1e293b',
  boxSizing: 'border-box',
};

// ── Page 1: Current state + AI insights ──────────────────────────────────────

export function ReportPage1({ lakeName, metrics, insights, s2Date }: ReportContentProps) {
  const now = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const wac = metrics.water_area_change;
  const wcp = metrics.weed_coverage_pct;

  return (
    <div style={PAGE_STYLE}>
      <ReportHeader lakeName={lakeName} date={now} />

      {/* Data quality chips */}
      <div style={{ display: 'flex', gap: 7, marginBottom: 16, flexWrap: 'wrap' }}>
        {[
          { label: 'Satellite Date', value: s2Date ?? metrics.date, color: '#3b82f6' },
          { label: 'Samples', value: `${metrics.sample_count} composites`, color: '#8b5cf6' },
          { label: 'Cloud Cover', value: `${metrics.cloud_cover?.toFixed(1) ?? '—'}%`, color: '#f59e0b' },
          { label: 'Source', value: 'Sentinel-2 SR', color: '#10b981' },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ background: '#f8fafc', border: `1px solid ${color}33`, borderRadius: 20, padding: '3px 10px', fontSize: 10 }}>
            <span style={{ color: '#64748b' }}>{label}: </span>
            <span style={{ fontWeight: 600, color }}>{value}</span>
          </div>
        ))}
      </div>

      {/* AI Health assessment */}
      <HealthBanner insights={insights} />

      {/* Metrics */}
      <div style={{ marginBottom: 16 }}>
        <SectionTitle title="Current Water Quality Metrics" subtitle={`As of ${metrics.date}`} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <MetricChip label="Water Index (NDWI)" value={metrics.ndwi_mean.toFixed(3)} st={ndwiStatus(metrics.ndwi_mean)} />
          <MetricChip label="Turbidity Index" value={metrics.turbidity_mean.toFixed(4)} unit="idx" st={turbStatus(metrics.turbidity_mean)} />
          <MetricChip label="Blue-Green Algae" value={metrics.bga_mean.toFixed(4)} unit="idx" st={bgaStatus(metrics.bga_mean)} />
          <MetricChip label="Suspended Solids (TSS)" value={metrics.tss_mean.toFixed(4)} unit="idx" st={tssStatus(metrics.tss_mean)} />
          <MetricChip label="Water Spread Change"
            value={wac != null ? `${wac > 0 ? '+' : ''}${wac.toFixed(1)}%` : 'N/A'}
            st={{ label: (wac ?? 0) >= 0 ? 'Stable/Growing' : 'Shrinking', color: (wac ?? 0) >= 0 ? '#16a34a' : '#dc2626', bg: (wac ?? 0) >= 0 ? '#dcfce7' : '#fee2e2' }} />
          <MetricChip label="Weed Coverage"
            value={wcp != null ? `${wcp.toFixed(1)}%` : 'N/A'}
            st={{ label: (wcp ?? 0) < 15 ? 'Low' : (wcp ?? 0) < 30 ? 'Moderate' : 'High', color: (wcp ?? 0) < 15 ? '#16a34a' : (wcp ?? 0) < 30 ? '#d97706' : '#dc2626', bg: (wcp ?? 0) < 15 ? '#dcfce7' : (wcp ?? 0) < 30 ? '#fef9c3' : '#fee2e2' }} />
        </div>
      </div>

      {/* AI Recommended interventions */}
      <div style={{ marginBottom: 14 }}>
        <SectionTitle title="AI Recommended Interventions" subtitle="Priority actions based on satellite analysis" />
        <InterventionsList items={insights.interventions} />
      </div>

      {/* CSR opportunity */}
      <div style={{ background: 'linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)', border: '1px solid #bfdbfe', borderRadius: 10, padding: '12px 14px' }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#1d4ed8', marginBottom: 5 }}>CSR / Impact Opportunity</div>
        <div style={{ fontSize: 10, color: '#334155', lineHeight: 1.6 }}>{insights.csr_opportunity}</div>
      </div>

      <Footer page={1} total={2} />
    </div>
  );
}

// ── Page 2: Historical analysis + bathymetry ──────────────────────────────────

export function ReportPage2({ lakeName, waterHistory, bathymetry, terrain }: ReportContentProps) {
  const histData = (waterHistory?.monthly_data ?? []).map((m) => ({
    date: m.date.slice(0, 7),
    area: m.water_area_km2,
    ndwi: m.ndwi_mean,
    turb: m.turbidity_mean,
  }));
  const sample = histData.length > 48
    ? histData.filter((_, i) => i % Math.ceil(histData.length / 48) === 0)
    : histData;
  const summary = waterHistory?.summary;

  return (
    <div style={PAGE_STYLE}>
      {/* Page 2 header strip */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, paddingBottom: 10, borderBottom: '2px solid #e2e8f0' }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{lakeName} — Historical Analysis</div>
        <div style={{ fontSize: 9, color: '#94a3b8', fontWeight: 600, letterSpacing: 1 }}>AQUAGEN REPORT · PAGE 2</div>
      </div>

      {/* 5-year summary */}
      {summary && (
        <div style={{ marginBottom: 16 }}>
          <SectionTitle title="5-Year Water Body Summary" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 8 }}>
            <StatBox label="Peak Area" value={`${summary.max_area_km2.toFixed(2)} km²`} />
            <StatBox label="Min Area" value={`${summary.min_area_km2.toFixed(2)} km²`} />
            <StatBox label="Area Change" value={`${summary.area_change_pct > 0 ? '+' : ''}${summary.area_change_pct.toFixed(1)}%`} sub="5-year trend"
              highlight={summary.area_change_pct > 0} />
            <StatBox label="Trend" value={summary.trend.charAt(0).toUpperCase() + summary.trend.slice(1)}
              highlight={summary.trend === 'improving'} />
          </div>
          {summary.max_volume_mcm != null && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              <StatBox label="Peak Volume" value={`${summary.max_volume_mcm.toFixed(2)} MCM`} />
              <StatBox label="Min Volume" value={`${(summary.min_volume_mcm ?? 0).toFixed(2)} MCM`} />
              <StatBox label="Avg Weed Cover" value={`${summary.avg_weed_coverage_pct.toFixed(1)}%`} sub="of water surface" />
            </div>
          )}
        </div>
      )}

      {/* Water area trend */}
      {sample.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <SectionTitle title="Water Area Trend (5 Years)" subtitle="Monthly Sentinel-2 composite" />
          <div style={{ background: '#f8fafc', borderRadius: 10, padding: '10px 6px 2px', border: '1px solid #e2e8f0' }}>
            <AreaTrendChart data={sample} />
          </div>
        </div>
      )}

      {/* NDWI + turbidity trend */}
      {sample.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <SectionTitle title="Water Quality Trend" subtitle="Blue = NDWI health index · Amber = Turbidity · Green dashed = NDWI health threshold (0.3)" />
          <div style={{ background: '#f8fafc', borderRadius: 10, padding: '10px 6px 2px', border: '1px solid #e2e8f0' }}>
            <NdwiTurbChart data={sample} />
          </div>
          <div style={{ display: 'flex', gap: 14, marginTop: 5, paddingLeft: 6 }}>
            {[{ color: '#3b82f6', label: 'NDWI (≥0.3 healthy)' }, { color: '#f59e0b', label: 'Turbidity (≤0.04 clear)' }].map(({ color, label }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 9, color: '#64748b' }}>
                <div style={{ width: 18, height: 2, background: color, borderRadius: 2 }} />{label}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bathymetry */}
      {bathymetry && (
        <div style={{ marginBottom: 16 }}>
          <SectionTitle title="Bathymetry & Volume" subtitle={bathymetry.date ? `Survey: ${bathymetry.date}` : undefined} />
          <div style={{ display: 'flex', gap: 14 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 7, marginBottom: 7 }}>
                <StatBox label="Max Depth" value={`${bathymetry.maxDepth.toFixed(1)} m`} />
                <StatBox label="Volume" value={`${bathymetry.volume.toFixed(2)} MCM`} />
                <StatBox label="Surface Area" value={`${bathymetry.area.toFixed(2)} km²`} />
              </div>
              {terrain && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 7 }}>
                  <StatBox label="Surface Elevation" value={`${terrain.water_surface_elevation.toFixed(1)} m ASL`} />
                  <StatBox label="Terrain Volume Est." value={`${terrain.volume_estimate_mcm.toFixed(2)} MCM`} />
                </div>
              )}
            </div>
            <div style={{ width: 220 }}>
              <div style={{ background: '#f8fafc', borderRadius: 10, padding: '8px 4px 2px', border: '1px solid #e2e8f0' }}>
                <DepthZoneChart zones={bathymetry.depthZones} />
              </div>
              <div style={{ fontSize: 9, color: '#94a3b8', textAlign: 'center', marginTop: 3 }}>Depth zone area distribution</div>
            </div>
          </div>
        </div>
      )}

      <Footer page={2} total={2} />
    </div>
  );
}
