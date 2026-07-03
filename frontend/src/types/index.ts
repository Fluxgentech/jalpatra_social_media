export interface SatellitePoint {
  latitude: number;
  longitude: number;
  ndwi_mean: number;
  turbidity_mean: number;
  bga_mean: number;
  chl_mean: number;
  tss_mean: number;
}

export interface TimeSeriesPoint {
  date: string;
  ndwi_mean: number;
  bga_mean: number;
  chl_mean: number;
  turbidity_mean: number;
  tss_mean: number;
  cloud_cover: number;
  water_fraction?: number;
  ndvi_mean?: number;
  clarity_index?: number;
}

export interface BathymetryData {
  maxDepth: number;
  volume: number; // MCM
  area: number;   // sq km
  depthZones: DepthZone[];
  date?: string;
}

export interface DepthZone {
  label: string;
  percentage: number;
  depth: string;
}

export interface CurrentMetrics {
  ndwi_mean: number;
  turbidity_mean: number;
  bga_mean: number;
  chl_mean: number;
  tss_mean: number;
  sample_count: number;
  cloud_cover: number;
  date: string;
  water_area_change?: number | null;
  weed_coverage_pct?: number | null;
  clarity_index?: number | null;
  silt_index?: number | null;
}

export interface InsightsData {
  health: string;
  health_status: 'good' | 'moderate' | 'poor' | 'critical';
  interventions: string[];
  csr_opportunity: string;
}

export interface TileLayerInfo {
  tile_url: string;
  date: string;
  viz: string;
}

export interface AnalyzeResponse {
  available_dates: string[];
  time_series: TimeSeriesPoint[];
  current_metrics: CurrentMetrics;
  insights: InsightsData;
  tile_layers?: Record<string, TileLayerInfo>;
  sampled_points?: SatellitePoint[];
}

export interface SelectedLake {
  name: string;
  displayName: string;
  bbox: [number, number, number, number]; // [minLat, minLon, maxLat, maxLon]
  centroid: [number, number]; // [lat, lon]
  osmId?: string;
  osmType?: string;
  geojson?: object | null;
}

export interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  boundingbox: string[];
  type: string;
  osm_id: number;
  osm_type: string;
}

export interface MetricCardProps {
  label: string;
  value: string | number;
  unit?: string;
  status: 'good' | 'moderate' | 'poor' | 'critical' | 'neutral';
  description?: string;
  icon?: string;
  change?: number;
}

export type ColorParam = 'turbidity_mean' | 'ndwi_mean' | 'bga_mean' | 'tss_mean' | 'chl_mean';

// ---------------------------------------------------------------------------
// Terrain / 3D lake analysis types
// ---------------------------------------------------------------------------

export interface HypsometricPoint {
  elevation_m: number;   // water surface elevation (m ASL)
  area_km2: number;      // water surface area at this level
  volume_mcm: number;    // cumulative volume from floor to this level
}

export interface TerrainData {
  elevation_grid: number[][];
  bathymetry_grid: (number | null)[][] | null;
  globathy_grid: (number | null)[][] | null;
  x_coords: number[];
  y_coords: number[];
  elevation_min: number;
  elevation_max: number;
  water_surface_elevation: number;
  max_depth_m: number;
  volume_estimate_mcm: number;
  hypsometric_curve?: HypsometricPoint[] | null;
  bathymetry_source?: 'globathy' | 'stumpf' | 'none' | null;
  satellite_texture_url?: string | null;
}

// ---------------------------------------------------------------------------
// Water history types
// ---------------------------------------------------------------------------

export interface MonthlyWaterData {
  date: string;          // "YYYY-MM"
  water_area_km2: number;
  water_fraction: number;
  ndwi_mean: number;
  ndvi_mean: number;     // weed coverage proxy
  turbidity_mean: number;
  clarity_index: number; // B2/(B2+B4)
  silt_index: number;    // TSS proxy
  volume_mcm?: number | null;                 // estimated water volume in MCM
  cloud_cover_pct?: number | null;            // CLOUDY_PIXEL_PERCENTAGE of best image
  low_confidence?: boolean | null;            // true when cloud_cover_pct > 40%
  water_surface_elev_m?: number | null;       // ICESat-2 measured surface elevation (m ASL)
  elev_source?: 'icesat2' | 'ndwi_derived' | null;  // how elevation was obtained
}

export interface WaterMaskFrame {
  date: string;
  water_fraction_grid: number[][];  // 32x32
}

export interface WaterHistorySummary {
  max_area_km2: number;
  min_area_km2: number;
  area_change_pct: number;
  avg_weed_coverage_pct: number;
  trend: 'improving' | 'degrading' | 'stable';
  max_volume_mcm?: number | null;
  min_volume_mcm?: number | null;
}

export interface WaterHistoryData {
  monthly_data: MonthlyWaterData[];
  water_masks: WaterMaskFrame[];
  summary: WaterHistorySummary;
}

// ---------------------------------------------------------------------------
// Validate point / extract boundary API types
// ---------------------------------------------------------------------------

export interface ValidatePointResponse {
  is_water: boolean;
  water_type: string;
  ndwi_value: number;
  jrc_occurrence?: number;
  suggested_name: string;
}

export interface ExtractBoundaryResponse {
  geojson: object;
  area_km2: number;
  centroid: [number, number]; // [lat, lon]
  bbox: [number, number, number, number]; // [minLat, minLon, maxLat, maxLon]
}
