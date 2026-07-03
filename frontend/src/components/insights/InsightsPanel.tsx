import React from 'react';
import { useLakeStore } from '../../store/useLakeStore';

const statusConfig = {
  good: {
    label: 'Healthy',
    color: 'text-green-400',
    bg: 'bg-green-500/10',
    border: 'border-green-500/30',
    dot: 'bg-green-400',
  },
  moderate: {
    label: 'Moderate Stress',
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    dot: 'bg-amber-400',
  },
  poor: {
    label: 'Poor Condition',
    color: 'text-orange-400',
    bg: 'bg-orange-500/10',
    border: 'border-orange-500/30',
    dot: 'bg-orange-400',
  },
  critical: {
    label: 'Critical',
    color: 'text-red-400',
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
    dot: 'bg-red-400',
  },
};

const InsightsPanel: React.FC = () => {
  const { insights, loading, demoMode } = useLakeStore();

  if (loading && !insights) {
    return (
      <div>
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
          AI Insights
        </h2>
        <div className="space-y-3">
          <div className="skeleton h-20 rounded-xl" />
          <div className="skeleton h-28 rounded-xl" />
          <div className="skeleton h-20 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          AI Insights
        </h2>
        {demoMode && (
          <span className="text-xs bg-sky-500/20 text-sky-400 px-2 py-0.5 rounded-full border border-sky-500/30">
            Demo
          </span>
        )}
      </div>

      {!insights ? (
        <div className="bg-slate-800/50 rounded-xl p-6 border border-slate-700 text-center">
          <div className="text-4xl mb-3">&#129302;</div>
          <p className="text-slate-400 text-sm">
            Select a lake and run the analysis to see AI-powered insights.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Health Status */}
          {(() => {
            const cfg = statusConfig[insights.health_status] ?? statusConfig.moderate;
            return (
              <div className={`rounded-xl p-4 border ${cfg.border} ${cfg.bg}`}>
                <div className="flex items-center gap-2 mb-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${cfg.dot}`} />
                  <h3 className={`text-sm font-semibold ${cfg.color}`}>
                    Health Status: {cfg.label}
                  </h3>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{insights.health}</p>
              </div>
            );
          })()}

          {/* Interventions */}
          <div className="rounded-xl p-4 border border-blue-500/30 bg-blue-500/10">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-blue-400">&#128295;</span>
              <h3 className="text-sm font-semibold text-blue-400">Recommended Interventions</h3>
            </div>
            <ul className="space-y-2">
              {insights.interventions.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                  <span className="text-blue-400 mt-0.5 flex-shrink-0">&#8226;</span>
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* CSR Opportunity */}
          <div className="rounded-xl p-4 border border-purple-500/30 bg-purple-500/10">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-purple-400">&#128200;</span>
              <h3 className="text-sm font-semibold text-purple-400">CSR / NGO Opportunity</h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{insights.csr_opportunity}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default InsightsPanel;
