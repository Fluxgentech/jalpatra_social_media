import React from 'react';
import { useLakeStore } from '../../store/useLakeStore';
// Each step's done-state is driven by reactive store selectors, not snapshots.

const STEPS = [
  { label: 'Satellite analysis',       detail: 'Fetching Sentinel-2 imagery, computing NDWI, turbidity & time series', icon: '🛰' },
  { label: 'Building 3D terrain model', detail: 'Processing DEM elevation and constructing 3D mesh',                   icon: '🏔' },
  { label: 'Water history',             detail: 'Computing monthly water level variations over 2 years',               icon: '📈' },
  { label: 'Loading map tiles',         detail: 'Preparing satellite imagery layers for the map',                      icon: '🗺' },
  { label: 'AI insights',               detail: 'Synthesising lake health assessment and recommendations',             icon: '✦' },
];

const ProcessingScreen: React.FC = () => {
  const selectedLake         = useLakeStore((s) => s.selectedLake);
  const metrics              = useLakeStore((s) => s.metrics);
  const terrainData          = useLakeStore((s) => s.terrainData);
  const waterHistoryLoaded   = useLakeStore((s) => s.waterHistoryLoaded);
  const eagerTilesCount      = useLakeStore((s) => Object.keys(s.eagerTiles).length);
  const insights             = useLakeStore((s) => s.insights);

  const stepStates = [
    !!metrics,
    !!terrainData,
    waterHistoryLoaded,
    eagerTilesCount > 0,
    !!insights,
  ];
  const completedCount = stepStates.filter(Boolean).length;

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-slate-950 px-6 py-12 relative overflow-hidden">
      {/* Animated background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-sky-500/5 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/3 left-1/3 w-[300px] h-[300px] bg-emerald-500/5 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      <div className="relative z-10 w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="relative inline-flex items-center justify-center w-20 h-20 mb-4">
            <div className="w-20 h-20 rounded-full border-2 border-slate-700 absolute" />
            <div className="w-20 h-20 rounded-full border border-sky-500/30 absolute animate-spin" style={{ animationDuration: '3s' }}>
              <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-sky-400 rounded-full shadow-lg shadow-sky-400/50" />
            </div>
            <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center">
              <span className="text-lg">🌍</span>
            </div>
          </div>
          <h2 className="text-xl font-bold text-white mb-1">Analysing Satellite Data</h2>
          {selectedLake && (
            <p className="text-sm text-slate-400">
              Processing <span className="text-sky-400 font-medium">{selectedLake.name}</span>
            </p>
          )}
        </div>

        {/* Steps — all run in parallel, each ticks done when its data arrives */}
        <div className="space-y-3">
          {STEPS.map((step, idx) => {
            const isDone = stepStates[idx];
            // active = not done yet (all start active simultaneously)
            const isActive = !isDone;

            return (
              <div
                key={idx}
                className={`flex items-start gap-4 rounded-xl px-4 py-3 border transition-all duration-500 ${
                  isDone
                    ? 'bg-emerald-500/5 border-emerald-500/20'
                    : 'bg-sky-500/5 border-sky-500/20'
                }`}
              >
                {/* Status indicator */}
                <div className="flex-shrink-0 mt-0.5">
                  {isDone ? (
                    <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center">
                      <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 16 16" fill="none">
                        <path d="M3 8l3.5 3.5L13 5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  ) : (
                    <div className="w-6 h-6 rounded-full border-2 border-sky-400 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-medium transition-colors ${isDone ? 'text-emerald-400' : 'text-white'}`}>
                      {step.label}
                    </span>
                    {isActive && (
                      <span className="flex gap-0.5">
                        {[0, 1, 2].map((i) => (
                          <span key={i} className="w-1 h-1 rounded-full bg-sky-400 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                        ))}
                      </span>
                    )}
                  </div>
                  <p className={`text-xs mt-0.5 ${isDone ? 'text-emerald-500/70' : 'text-slate-400'}`}>
                    {step.detail}
                  </p>
                </div>

                <span className="text-base flex-shrink-0 opacity-60">{step.icon}</span>
              </div>
            );
          })}
        </div>

        {/* Progress bar */}
        <div className="mt-6">
          <div className="flex justify-between text-xs text-slate-500 mb-1.5">
            <span>Progress</span>
            <span>{Math.round((completedCount / STEPS.length) * 100)}%</span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${(completedCount / STEPS.length) * 100}%` }}
            />
          </div>
        </div>

        <p className="text-center text-xs text-slate-600 mt-6">
          All steps run in parallel — results appear as each completes
        </p>
      </div>
    </div>
  );
};

export default ProcessingScreen;
