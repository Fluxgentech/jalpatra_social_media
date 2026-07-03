import React from 'react';
import { useLakeStore } from '../../store/useLakeStore';
import MetricCard from './MetricCard';
import type { MetricCardProps } from '../../types';

function getNdwiStatus(v: number): MetricCardProps['status'] {
  if (v >= 0.3) return 'good';
  if (v >= 0.1) return 'moderate';
  if (v >= 0.0) return 'poor';
  return 'critical';
}

function getTurbidityStatus(v: number): MetricCardProps['status'] {
  // Raw Sentinel-2 index (0–1 range), not NTU
  if (v <= 0.04) return 'good';
  if (v <= 0.07) return 'moderate';
  if (v <= 0.10) return 'poor';
  return 'critical';
}

function getBgaStatus(v: number): MetricCardProps['status'] {
  if (v <= 0.06) return 'good';
  if (v <= 0.10) return 'moderate';
  if (v <= 0.15) return 'poor';
  return 'critical';
}

function getTssStatus(v: number): MetricCardProps['status'] {
  if (v <= 0.04) return 'good';
  if (v <= 0.07) return 'moderate';
  if (v <= 0.10) return 'poor';
  return 'critical';
}

function getCloudStatus(v: number): MetricCardProps['status'] {
  if (v <= 20) return 'good';
  if (v <= 50) return 'moderate';
  return 'poor';
}

const MetricsPanel: React.FC = () => {
  const { metrics, loading, demoMode } = useLakeStore();

  if (loading && !metrics) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="bg-slate-800/50 rounded-xl p-6 text-center text-slate-400 border border-slate-700">
        <p>Select a lake to see satellite metrics.</p>
      </div>
    );
  }

  const cards: MetricCardProps[] = [
    {
      label: 'Water Index (NDWI)',
      value: metrics.ndwi_mean.toFixed(3),
      status: getNdwiStatus(metrics.ndwi_mean),
      description:
        metrics.ndwi_mean >= 0.3
          ? 'Healthy open water'
          : metrics.ndwi_mean >= 0.1
          ? 'Moderate water stress'
          : 'Significant degradation',
    },
    {
      label: 'Turbidity Index',
      value: metrics.turbidity_mean.toFixed(4),
      unit: 'index',
      status: getTurbidityStatus(metrics.turbidity_mean),
      description:
        metrics.turbidity_mean <= 0.04
          ? 'Clear water'
          : metrics.turbidity_mean <= 0.07
          ? 'Moderate particulate load'
          : 'High turbidity — poor visibility',
    },
    {
      label: 'Blue-Green Algae',
      value: metrics.bga_mean.toFixed(4),
      unit: 'index',
      status: getBgaStatus(metrics.bga_mean),
      description:
        metrics.bga_mean <= 0.06
          ? 'Low cyanobacteria'
          : metrics.bga_mean <= 0.10
          ? 'Elevated — monitor closely'
          : 'Bloom risk — intervention needed',
    },
    {
      label: 'Suspended Solids',
      value: metrics.tss_mean.toFixed(4),
      unit: 'index',
      status: getTssStatus(metrics.tss_mean),
      description: 'Sediment & particulate load from runoff',
    },
    {
      label: 'Water Spread Change',
      value:
        metrics.water_area_change !== undefined && metrics.water_area_change !== null
          ? `${metrics.water_area_change > 0 ? '+' : ''}${metrics.water_area_change.toFixed(1)}%`
          : 'N/A',
      status:
        metrics.water_area_change !== undefined && metrics.water_area_change !== null
          ? metrics.water_area_change >= 0
            ? 'good'
            : metrics.water_area_change > -5
            ? 'moderate'
            : 'poor'
          : 'neutral',
      description: 'First 3 vs last 3 months NDWI',
      change: metrics.water_area_change ?? undefined,
    },
    {
      label: 'Cloud Cover',
      value: metrics.cloud_cover !== undefined ? `${metrics.cloud_cover.toFixed(1)}%` : 'N/A',
      status: metrics.cloud_cover !== undefined ? getCloudStatus(metrics.cloud_cover) : 'neutral',
      description: `Image date: ${metrics.date}`,
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          Water Quality Metrics
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">{metrics.sample_count} monthly composites</span>
          {demoMode && (
            <span className="text-xs bg-sky-500/20 text-sky-400 px-2 py-0.5 rounded-full border border-sky-500/30">
              Demo
            </span>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {cards.map((card) => (
          <MetricCard key={card.label} {...card} />
        ))}
      </div>
    </div>
  );
};

export default MetricsPanel;
