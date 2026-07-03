import React, { useState } from 'react';
import MapView from '../map/MapView';
import type { SelectedLake } from '../../types';

interface BoundaryScreenProps {
  lake: SelectedLake;
  onMapClick: (lat: number, lon: number) => void;
  onPaintConfirm: (geojson: object) => void;
  onConfirm: () => void;
}

const BoundaryScreen: React.FC<BoundaryScreenProps> = ({ lake, onMapClick, onPaintConfirm, onConfirm }) => {
  const hasGeojson = !!(lake.geojson as any)?.features?.length;
  const [paintMode, setPaintMode] = useState(false);

  return (
    <div className="flex-1 relative overflow-hidden">
      <div className="absolute inset-0">
        <MapView
          onMapClick={onMapClick}
          onPaintConfirm={(geojson) => {
            setPaintMode(false);
            onPaintConfirm(geojson);
          }}
          paintModeActive={paintMode}
          onPaintModeChange={setPaintMode}
          initialPaintGeojson={lake.geojson as object | null}
        />
      </div>

      {/* Top banner */}
      {!paintMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1100] pointer-events-none">
          <div className="bg-slate-900/95 backdrop-blur border border-violet-500/30 rounded-xl px-5 py-2.5 shadow-xl flex items-center gap-3">
            <div className="w-2 h-2 bg-violet-400 rounded-full animate-pulse flex-shrink-0" />
            <div>
              <span className="text-sm font-semibold text-white">{lake.name}</span>
              <span className="text-xs text-slate-400 ml-2">
                {hasGeojson ? '— boundary detected. Refine or confirm to start' : '— draw boundary to begin analysis'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom card */}
      {!paintMode && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-[1100]">
          <div className="bg-slate-900/95 backdrop-blur border border-slate-700 rounded-2xl px-6 py-4 shadow-2xl max-w-md w-max">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-semibold text-violet-400 uppercase tracking-wide">Step 2 · Define Boundary</span>
            </div>

            <div className="flex items-start gap-4">
              {/* Refine — activates paint mode */}
              <button
                onClick={() => setPaintMode(true)}
                className="flex-1 text-center group rounded-xl p-2 hover:bg-violet-500/10 transition-all border border-transparent hover:border-violet-500/30 cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/30 group-hover:bg-violet-500/25 flex items-center justify-center mx-auto mb-2 transition-all">
                  <span className="text-lg">✏️</span>
                </div>
                <p className="text-xs font-medium text-white mb-0.5">Refine Boundary</p>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Click to manually paint a precise outline
                </p>
              </button>

              <div className="w-px bg-slate-700 self-stretch" />

              {/* Use detected — directly starts analysis */}
              <button
                onClick={onConfirm}
                className="flex-1 text-center group rounded-xl p-2 hover:bg-emerald-500/10 transition-all border border-transparent hover:border-emerald-500/30 cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 group-hover:bg-emerald-500/25 flex items-center justify-center mx-auto mb-2 transition-all">
                  <span className="text-base font-bold text-emerald-400">✓</span>
                </div>
                <p className="text-xs font-medium text-white mb-0.5">
                  {hasGeojson ? 'Use Detected Boundary' : 'Use Bounding Box'}
                </p>
                <p className="text-[11px] text-slate-500 leading-snug">
                  {hasGeojson
                    ? 'Auto-extracted from satellite — click to start analysis'
                    : 'Use the approximate area and start analysis'}
                </p>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BoundaryScreen;
