import { create } from 'zustand';
import type {
  SelectedLake,
  SatellitePoint,
  CurrentMetrics,
  TimeSeriesPoint,
  BathymetryData,
  InsightsData,
  TileLayerInfo,
  TerrainData,
  WaterHistoryData,
} from '../types';
import {
  DEMO_LAKE,
  DEMO_AVAILABLE_DATES,
  DEMO_SATELLITE_POINTS,
  DEMO_METRICS,
  DEMO_TIME_SERIES,
  DEMO_BATHYMETRY,
  DEMO_INSIGHTS,
  DEMO_TERRAIN_DATA,
  DEMO_WATER_HISTORY,
} from '../data/mockData';

export type AnalysisStatus = 'idle' | 'loading' | 'success' | 'error';
export type MapViz = 'truecolor' | 'ndwi' | 'turbidity' | 'ndvi' | 'weed' | 'esri';

interface LakeStore {
  demoMode: boolean;
  selectedLake: SelectedLake | null;
  // true only after user explicitly clicks map or confirms paint boundary.
  // false after a search-navigate until the user clicks. useAnalysis and the
  // step machine both key off this — never off object-reference comparison.
  boundaryConfirmed: boolean;
  availableDates: string[];
  selectedDate: string | null;
  satellitePoints: SatellitePoint[];
  metrics: CurrentMetrics | null;
  timeSeries: TimeSeriesPoint[];
  bathymetry: BathymetryData | null;
  insights: InsightsData | null;
  tileLayers: Record<string, TileLayerInfo> | null;
  terrainData: TerrainData | null;
  waterHistory: WaterHistoryData | null;
  waterHistoryLoaded: boolean;
  show3D: boolean;
  loading: boolean;
  status: AnalysisStatus;
  statusMessage: string;
  errorMessage: string | null;
  colorParam: ColorParam;
  // Map viz state — persisted across 2D/3D switches
  activeViz: MapViz;
  eagerTiles: Record<string, { tile_url: string; date: string }>;
  tilesLoading: boolean;

  setDemoMode: (v: boolean) => void;
  setSelectedLake: (lake: SelectedLake | null) => void;
  confirmBoundary: (lake: SelectedLake) => void;  // map click or paint — sets boundaryConfirmed
  navigateLake: (lake: SelectedLake) => void;      // search fly-to — does NOT confirm
  pendingNavLake: SelectedLake | null;             // lake navigated to but not yet confirmed
  setAvailableDates: (dates: string[]) => void;
  setSelectedDate: (date: string | null) => void;
  setSatellitePoints: (points: SatellitePoint[]) => void;
  setMetrics: (m: CurrentMetrics | null) => void;
  setTimeSeries: (ts: TimeSeriesPoint[]) => void;
  setBathymetry: (b: BathymetryData | null) => void;
  setInsights: (i: InsightsData | null) => void;
  setTileLayers: (t: Record<string, TileLayerInfo> | null) => void;
  setTerrainData: (t: TerrainData | null) => void;
  setWaterHistory: (h: WaterHistoryData | null) => void;
  setShow3D: (v: boolean) => void;
  setLoading: (v: boolean) => void;
  setStatus: (s: AnalysisStatus, message?: string) => void;
  setErrorMessage: (msg: string | null) => void;
  setColorParam: (p: ColorParam) => void;
  setActiveViz: (v: MapViz) => void;
  setEagerTiles: (t: Record<string, { tile_url: string; date: string }>) => void;
  setTilesLoading: (v: boolean) => void;
  loadDemoData: () => void;
  clearAnalysis: () => void;
}

// Re-export so callers don't need a second import
type ColorParam = 'turbidity_mean' | 'ndwi_mean' | 'bga_mean' | 'tss_mean' | 'chl_mean';

export const useLakeStore = create<LakeStore>((set) => ({
  demoMode: false,
  pendingNavLake: null,
  selectedLake: null,
  boundaryConfirmed: false,
  availableDates: [],
  selectedDate: null,
  satellitePoints: [],
  metrics: null,
  timeSeries: [],
  bathymetry: null,
  insights: null,
  tileLayers: null,
  terrainData: null,
  waterHistory: null,
  waterHistoryLoaded: false,
  show3D: false,
  loading: false,
  status: 'idle',
  statusMessage: '',
  errorMessage: null,
  colorParam: 'ndwi_mean',
  activeViz: 'esri',
  eagerTiles: {},
  tilesLoading: false,

  setDemoMode: (v) => {
    set({ demoMode: v });
    if (v) {
      set({
        selectedLake: DEMO_LAKE,
        availableDates: DEMO_AVAILABLE_DATES,
        selectedDate: DEMO_AVAILABLE_DATES[DEMO_AVAILABLE_DATES.length - 1],
        satellitePoints: DEMO_SATELLITE_POINTS,
        metrics: DEMO_METRICS,
        timeSeries: DEMO_TIME_SERIES,
        bathymetry: DEMO_BATHYMETRY,
        insights: DEMO_INSIGHTS,
        terrainData: DEMO_TERRAIN_DATA,
        waterHistory: DEMO_WATER_HISTORY,
        status: 'idle',
        errorMessage: null,
      });
    } else {
      set({
        selectedLake: null,
        availableDates: [],
        selectedDate: null,
        satellitePoints: [],
        metrics: null,
        timeSeries: [],
        bathymetry: null,
        insights: null,
        terrainData: null,
        waterHistory: null,
        status: 'idle',
        errorMessage: null,
      });
    }
  },

  setSelectedLake: (lake) => set({ selectedLake: lake, boundaryConfirmed: false }),
  confirmBoundary: (lake) => set({ selectedLake: lake, boundaryConfirmed: true, pendingNavLake: null }),
  navigateLake: (lake) => set({ pendingNavLake: lake, selectedLake: lake, boundaryConfirmed: false }),
  setAvailableDates: (dates) => set({ availableDates: dates }),
  setSelectedDate: (date) => set({ selectedDate: date }),
  setSatellitePoints: (points) => set({ satellitePoints: points }),
  setMetrics: (m) => set({ metrics: m }),
  setTimeSeries: (ts) => set({ timeSeries: ts }),
  setBathymetry: (b) => set({ bathymetry: b }),
  setInsights: (i) => set({ insights: i }),
  setTileLayers: (t) => set({ tileLayers: t }),
  setTerrainData: (t) => set({ terrainData: t }),
  setWaterHistory: (h) => set({ waterHistory: h, waterHistoryLoaded: true }),
  setShow3D: (v) => set({ show3D: v }),
  setLoading: (v) => set({ loading: v }),
  setStatus: (s, message = '') => set({ status: s, statusMessage: message }),
  setErrorMessage: (msg) => set({ errorMessage: msg }),
  setColorParam: (p) => set({ colorParam: p }),
  setActiveViz: (v) => set({ activeViz: v }),
  setEagerTiles: (t) => set({ eagerTiles: t }),
  setTilesLoading: (v) => set({ tilesLoading: v }),

  loadDemoData: () => {
    set({
      selectedLake: DEMO_LAKE,
      availableDates: DEMO_AVAILABLE_DATES,
      selectedDate: DEMO_AVAILABLE_DATES[DEMO_AVAILABLE_DATES.length - 1],
      satellitePoints: DEMO_SATELLITE_POINTS,
      metrics: DEMO_METRICS,
      timeSeries: DEMO_TIME_SERIES,
      bathymetry: DEMO_BATHYMETRY,
      insights: DEMO_INSIGHTS,
      terrainData: DEMO_TERRAIN_DATA,
      waterHistory: DEMO_WATER_HISTORY,
      status: 'success',
      errorMessage: null,
    });
  },

  clearAnalysis: () => {
    set({
      availableDates: [],
      selectedDate: null,
      satellitePoints: [],
      metrics: null,
      timeSeries: [],
      bathymetry: null,
      insights: null,
      tileLayers: null,
      terrainData: null,
      waterHistory: null,
      waterHistoryLoaded: false,
      eagerTiles: {},
      tilesLoading: false,
      status: 'idle',
      errorMessage: null,
      // Do NOT reset boundaryConfirmed here — clearAnalysis is called at the
      // start of runAnalysis (after confirmation), so resetting it would
      // immediately flip the stepper back to step 2.
      pendingNavLake: null,
    });
  },
}));
