import React, { useCallback, Suspense, lazy, useEffect, useState } from 'react';
import { useLakeStore } from './store/useLakeStore';
import Header from './components/layout/Header';
import FlowStepper from './components/layout/FlowStepper';
import type { AppStep } from './components/layout/FlowStepper';
import LocateScreen from './components/layout/LocateScreen';
import BoundaryScreen from './components/layout/BoundaryScreen';
import ProcessingScreen from './components/layout/ProcessingScreen';
import MapView from './components/map/MapView';
import MetricsPanel from './components/analysis/MetricsPanel';
import TimeSeriesChart from './components/analysis/TimeSeriesChart';
import BathymetryPanel from './components/analysis/BathymetryPanel';
import InsightsPanel from './components/insights/InsightsPanel';
import WaterHistoryPanel from './components/analysis/WaterHistoryPanel';
import LakeReport from './components/report/LakeReport';
import ReportPreview from './components/report/ReportPreview';
import { useNominatim } from './hooks/useNominatim';
import { useAnalysis } from './hooks/useAnalysis';
import { apiClient } from './api/client';
import type { SelectedLake, ExtractBoundaryResponse } from './types';

// Lazy-load the 3D viewer to avoid bundling Three.js unless needed
const TerrainView3D = lazy(() => import('./components/map/TerrainView3D'));

const App: React.FC<{ onOpenSlides?: () => void }> = ({ onOpenSlides }) => {
  const {
    selectedLake,
    pendingNavLake,
    boundaryConfirmed,
    demoMode,
    setSelectedLake,
    confirmBoundary,
    loading,
    errorMessage,
    setErrorMessage,
    status,
    terrainData,
    waterHistory,
    show3D,
    setShow3D,
    metrics,
    clearAnalysis,
    setDemoMode,
  } = useLakeStore();

  const { reverseGeocode } = useNominatim();
  useAnalysis();

  // ── Boundary extraction loader state ──────────────────────────────────────
  const [validating, setValidating] = useState(false);
  const [validatingMsg, setValidatingMsg] = useState('Extracting boundary...');

  // ── Derive current step from app state ─────────────────────────────────────
  const [step, setStep] = useState<AppStep>('locate');
  const [maxReachedStep, setMaxReachedStep] = useState<AppStep>('locate');

  const STEP_ORDER: AppStep[] = ['locate', 'boundary', 'processing', 'results', 'report'];

  useEffect(() => {
    let derived: AppStep;
    if (demoMode && status === 'idle' && metrics) {
      derived = 'results';
    } else if (!selectedLake) {
      derived = 'locate';
    } else if (selectedLake === pendingNavLake && !boundaryConfirmed) {
      derived = 'locate';
    } else if (!boundaryConfirmed) {
      derived = 'boundary';
    } else if (status === 'success') {
      derived = 'results';
    } else {
      derived = 'processing';
    }

    // Only auto-advance; never auto-retreat from 'report'
    setStep((prev) => {
      if (prev === 'report' && derived === 'results') return 'report';
      return derived;
    });
    setMaxReachedStep((prev) => {
      const prevIdx = STEP_ORDER.indexOf(prev);
      const newIdx = STEP_ORDER.indexOf(derived);
      return newIdx > prevIdx ? derived : prev;
    });
  }, [selectedLake, pendingNavLake, boundaryConfirmed, loading, status, metrics, demoMode]);

  // ── Map interaction handlers ────────────────────────────────────────────────
  const handlePaintConfirm = useCallback(
    async (geojson: object) => {
      const ring: [number, number][] = (geojson as any).features?.[0]?.geometry?.coordinates?.[0] ?? [];
      const lons = ring.map((c) => c[0]);
      const lats = ring.map((c) => c[1]);
      const minLat = Math.min(...lats), maxLat = Math.max(...lats);
      const minLon = Math.min(...lons), maxLon = Math.max(...lons);
      const centroid: [number, number] = [(minLat + maxLat) / 2, (minLon + maxLon) / 2];

      const nominatimResult = await reverseGeocode(centroid[0], centroid[1]);
      const name = nominatimResult?.display_name?.split(',')[0]?.trim() ?? 'Painted Lake';
      const displayName = nominatimResult?.display_name ?? name;

      confirmBoundary({
        name,
        displayName,
        bbox: [minLat, minLon, maxLat, maxLon],
        centroid,
        geojson: geojson as any,
      });
    },
    [reverseGeocode, setSelectedLake]
  );

  const handleMapClick = useCallback(
    async (lat: number, lon: number) => {
      if (validating) return;
      if (demoMode) {
        setErrorMessage('Toggle off Demo Mode to analyse a real lake');
        setTimeout(() => setErrorMessage(null), 3000);
        return;
      }

      setErrorMessage(null);
      setValidating(true);
      setValidatingMsg('Extracting lake boundary...');

      // validate-point skipped — go straight to boundary extraction
      let extractedBoundary: ExtractBoundaryResponse | null = null;
      try {
        const res = await apiClient.post<ExtractBoundaryResponse>('/extract-boundary', {
          lat, lon, buffer_percent: 15
        });
        extractedBoundary = res.data;
      } catch {
        // Fall back to Nominatim bbox
      }

      setValidatingMsg('Fetching location name...');
      const nominatimResult = await reverseGeocode(lat, lon);
      setValidating(false);
      const displayName = nominatimResult?.display_name ?? `Lake at ${lat.toFixed(4)}, ${lon.toFixed(4)}`;
      const name = nominatimResult?.display_name?.split(',')[0]?.trim() || 'Selected Lake';

      const lake: SelectedLake = extractedBoundary
        ? {
            name,
            displayName,
            bbox: extractedBoundary.bbox as [number, number, number, number],
            centroid: extractedBoundary.centroid as [number, number],
            osmId: nominatimResult ? String(nominatimResult.osm_id) : undefined,
            osmType: nominatimResult?.osm_type,
            geojson: extractedBoundary.geojson,
          }
        : {
            name,
            displayName,
            bbox: nominatimResult
              ? [
                  Number(nominatimResult.boundingbox[0]),
                  Number(nominatimResult.boundingbox[2]),
                  Number(nominatimResult.boundingbox[1]),
                  Number(nominatimResult.boundingbox[3]),
                ] as [number, number, number, number]
              : [lat - 0.01, lon - 0.01, lat + 0.01, lon + 0.01] as [number, number, number, number],
            centroid: [lat, lon],
            osmId: nominatimResult ? String(nominatimResult.osm_id) : undefined,
            osmType: nominatimResult?.osm_type,
            geojson: null,
          };

      // Navigate to the lake and show boundary — do NOT start analysis yet.
      // User must confirm in Step 2 (via "Start Analysis" or paint confirm).
      setSelectedLake(lake);
    },
    [demoMode, reverseGeocode, setSelectedLake, setErrorMessage]
  );

  // Confirm current boundary and start analysis — reads lake from store
  // directly so it never uses a stale closure value
  const handleConfirmBoundary = useCallback(() => {
    const lake = useLakeStore.getState().selectedLake;
    if (!lake) return;
    confirmBoundary({ ...lake });
  }, [confirmBoundary]);

  // Navigate to a previously-reached step
  const handleStepClick = useCallback((s: AppStep) => {
    setStep(s);
  }, []);

  // Reset to locate step to analyse a different lake
  const handleReset = useCallback(() => {
    if (demoMode) {
      setDemoMode(false);
    } else {
      clearAnalysis();
      setSelectedLake(null);
    }
    setMaxReachedStep('locate');
  }, [demoMode, setDemoMode, clearAnalysis, setSelectedLake]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <Header onOpenSlides={onOpenSlides} />

      {/* Flow stepper — always visible */}
      <FlowStepper currentStep={step} onReset={handleReset} onStepClick={handleStepClick} maxReachedStep={maxReachedStep} />

      {/* Error banner */}
      {errorMessage && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-400 text-sm">
            <span>⚠</span>
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-amber-400 hover:text-amber-200 text-lg leading-none"
            aria-label="Dismiss"
          >
            &times;
          </button>
        </div>
      )}

      {/* Step views */}
      <main className="flex-1 flex flex-col overflow-hidden relative" style={{ height: 'calc(100vh - 117px)' }}>

        {/* ── Boundary extraction overlay ── */}
        {validating && (
          <div className="absolute inset-0 z-[2000] flex items-end justify-center pb-10 pointer-events-none">
            <div className="bg-slate-900/95 backdrop-blur border border-sky-500/40 rounded-2xl px-5 py-3.5 shadow-2xl flex items-center gap-3">
              <div className="relative w-7 h-7 flex-shrink-0">
                <span className="absolute inset-0 rounded-full border-2 border-sky-400 animate-ping opacity-60" />
                <span className="absolute inset-2 rounded-full bg-sky-400" />
              </div>
              <p className="text-sm font-semibold text-white">{validatingMsg}</p>
            </div>
          </div>
        )}

        {/* ── Step 1: Locate ─────────────────────────────────────────────── */}
        {step === 'locate' && (
          <LocateScreen onMapClick={handleMapClick} onPaintConfirm={handlePaintConfirm} />
        )}

        {/* ── Step 2: Boundary ───────────────────────────────────────────── */}
        {step === 'boundary' && selectedLake && (
          <BoundaryScreen
            lake={selectedLake}
            onMapClick={handleMapClick}
            onPaintConfirm={handlePaintConfirm}
            onConfirm={handleConfirmBoundary}
          />
        )}

        {/* ── Step 3: Processing ─────────────────────────────────────────── */}
        {step === 'processing' && <ProcessingScreen />}

        {/* ── Step 5: Report ─────────────────────────────────────────────── */}
        {step === 'report' && <ReportPreview onBack={() => setStep('results')} />}

        {/* ── Step 4: Results ────────────────────────────────────────────── */}
        {step === 'results' && (
          <div className="flex-1 flex flex-col lg:flex-row gap-0 overflow-hidden">
            {/* Map / 3D panel */}
            <div className="w-full lg:w-3/5 h-64 lg:h-full relative flex flex-col">
              {/* 2D / 3D toggle */}
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1100] flex gap-1 bg-slate-900/80 backdrop-blur rounded-lg border border-slate-700 p-0.5">
                <button
                  onClick={() => setShow3D(false)}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-all ${
                    !show3D ? 'bg-slate-700 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Map
                </button>
                <button
                  onClick={() => setShow3D(true)}
                  disabled={!terrainData}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                    show3D ? 'bg-sky-600 text-white shadow shadow-sky-500/30' : 'text-slate-400 hover:text-white'
                  }`}
                  title={!terrainData ? 'Terrain data not yet loaded' : 'Switch to 3D terrain view'}
                >
                  3D View
                </button>
              </div>

              {show3D && terrainData ? (
                <Suspense
                  fallback={
                    <div className="h-full w-full flex items-center justify-center bg-slate-900">
                      <span className="animate-spin text-sky-400 text-2xl mr-3">⟳</span>
                      <span className="text-slate-400 text-sm">Loading 3D viewer...</span>
                    </div>
                  }
                >
                  <TerrainView3D terrain={terrainData} waterHistory={waterHistory} lakeGeojson={selectedLake?.geojson ?? null} />
                </Suspense>
              ) : (
                <MapView onMapClick={handleMapClick} onPaintConfirm={handlePaintConfirm} />
              )}
            </div>

            {/* Analysis sidebar */}
            <div className="w-full lg:w-2/5 flex flex-col overflow-y-auto bg-slate-950 border-l border-slate-800">
              {/* Lake name header */}
              {selectedLake && (
                <div className="px-4 pt-4 pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-emerald-400 rounded-full" />
                    <h2 className="text-base font-semibold text-white truncate flex-1">{selectedLake.name}</h2>
                    {demoMode && (
                      <span className="text-xs bg-sky-500/20 text-sky-400 px-2 py-0.5 rounded-full border border-sky-500/30 flex-shrink-0">
                        Demo
                      </span>
                    )}
                    <button
                      onClick={() => { setStep('report'); setMaxReachedStep('report'); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow shadow-emerald-500/20"
                    >
                      <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none"><path d="M8 2v8m0 0L5 7m3 3l3-3M2 13h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      Report
                    </button>
                    <button
                      onClick={handleReset}
                      className="text-xs text-slate-500 hover:text-sky-400 transition-colors flex items-center gap-1 flex-shrink-0 px-2 py-1 rounded hover:bg-sky-500/10"
                      title="Analyse a different lake"
                    >
                      ← New search
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 truncate ml-4">{selectedLake.displayName}</p>
                </div>
              )}

              <div className="flex-1 p-4 space-y-6">
                <MetricsPanel />
                <TimeSeriesChart />
                <InsightsPanel />
                <BathymetryPanel />
                {waterHistory && <WaterHistoryPanel data={waterHistory} />}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
