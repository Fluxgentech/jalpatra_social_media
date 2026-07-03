import React from 'react';
import MapView from '../map/MapView';
import { useLakeStore } from '../../store/useLakeStore';

interface LocateScreenProps {
  onMapClick: (lat: number, lon: number) => void;
  onPaintConfirm: (geojson: object) => void;
}

const LocateScreen: React.FC<LocateScreenProps> = ({ onMapClick, onPaintConfirm }) => {
  const { pendingNavLake } = useLakeStore();
  const hasNavigated = !!pendingNavLake;

  return (
    <div className="flex-1 relative overflow-hidden">
      {/* Full-screen map */}
      <div className="absolute inset-0">
        <MapView onMapClick={onMapClick} onPaintConfirm={onPaintConfirm} />
      </div>

      {/* Floating instruction card — bottom center */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-[1100] pointer-events-none">
        <div className={`bg-slate-900/95 backdrop-blur border rounded-2xl px-6 py-4 shadow-2xl max-w-sm w-max text-center transition-all duration-300 ${
          hasNavigated ? 'border-sky-500/50' : 'border-slate-700'
        }`}>
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className={`w-2 h-2 rounded-full animate-pulse ${hasNavigated ? 'bg-emerald-400' : 'bg-sky-400'}`} />
            <span className={`text-xs font-semibold uppercase tracking-wide ${hasNavigated ? 'text-emerald-400' : 'text-sky-400'}`}>
              Step 1 · Find a Lake
            </span>
          </div>

          {hasNavigated ? (
            <>
              <p className="text-sm text-white font-medium mb-1">
                Map moved to <span className="text-sky-400">{pendingNavLake.name}</span>
              </p>
              <p className="text-xs text-slate-400">
                Now <strong className="text-white">click directly on the water</strong> to confirm this location
              </p>
              <div className="flex items-center justify-center gap-1.5 mt-3 text-xs text-amber-400">
                <span>👆</span>
                <span>Click on the lake surface to continue</span>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-white font-medium mb-1">Search or click on any lake</p>
              <p className="text-xs text-slate-400">
                Use the search bar above or click directly on a water body on the map
              </p>
              <div className="flex items-center justify-center gap-4 mt-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="w-5 h-5 rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px]">⌨</span>
                  <span>Search by name</span>
                </div>
                <div className="w-px h-4 bg-slate-700" />
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="w-5 h-5 rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px]">👆</span>
                  <span>Click on map</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default LocateScreen;
