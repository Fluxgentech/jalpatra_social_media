import type {
  SatellitePoint,
  TimeSeriesPoint,
  BathymetryData,
  CurrentMetrics,
  InsightsData,
  SelectedLake,
  TerrainData,
  WaterHistoryData,
  MonthlyWaterData,
  WaterMaskFrame,
} from '../types';

// ---------------------------------------------------------------------------
// Demo lake — Powai Lake, Mumbai
// ---------------------------------------------------------------------------
export const DEMO_LAKE: SelectedLake = {
  name: 'Powai Lake',
  displayName: 'Powai Lake, Mumbai, Maharashtra, India',
  bbox: [19.1120, 72.8980, 19.1280, 72.9200],
  centroid: [19.1197, 72.9087],
  osmId: '3972073',
  osmType: 'way',
  geojson: null,
};

// ---------------------------------------------------------------------------
// Available dates (ISO 8601 — matches backend format)
// ---------------------------------------------------------------------------
export const DEMO_AVAILABLE_DATES: string[] = [
  '2024-01-15',
  '2024-02-02',
  '2024-02-19',
  '2024-03-07',
  '2024-03-24',
  '2024-04-10',
  '2024-04-28',
  '2024-05-14',
  '2024-05-30',
  '2024-06-16',
  '2024-07-03',
  '2024-07-20',
  '2024-08-06',
  '2024-08-23',
  '2024-09-09',
  '2024-09-26',
  '2024-10-13',
  '2024-10-30',
  '2024-11-16',
  '2024-12-03',
  '2024-12-20',
];

// ---------------------------------------------------------------------------
// Satellite points — generated from seed positions around Powai Lake
// ---------------------------------------------------------------------------
function generateSatellitePoints(): SatellitePoint[] {
  const centerLat = 19.1197;
  const centerLon = 72.9087;

  const seed = [
    { dlat: 0.002, dlon: -0.008, turb: 0.042, ndwi: 0.38 },
    { dlat: 0.003, dlon: -0.005, turb: 0.055, ndwi: 0.33 },
    { dlat: 0.004, dlon: -0.002, turb: 0.068, ndwi: 0.27 },
    { dlat: 0.003, dlon:  0.002, turb: 0.075, ndwi: 0.22 },
    { dlat: 0.002, dlon:  0.005, turb: 0.048, ndwi: 0.36 },
    { dlat: 0.001, dlon:  0.008, turb: 0.059, ndwi: 0.29 },
    { dlat: 0.000, dlon: -0.009, turb: 0.038, ndwi: 0.41 },
    { dlat: -0.001, dlon: -0.006, turb: 0.086, ndwi: 0.18 },
    { dlat: -0.002, dlon: -0.003, turb: 0.093, ndwi: 0.14 },
    { dlat: -0.003, dlon:  0.001, turb: 0.102, ndwi: 0.11 },
    { dlat: -0.002, dlon:  0.004, turb: 0.095, ndwi: 0.13 },
    { dlat: -0.001, dlon:  0.007, turb: 0.079, ndwi: 0.21 },
    { dlat:  0.000, dlon:  0.010, turb: 0.063, ndwi: 0.26 },
    { dlat:  0.001, dlon: -0.010, turb: 0.032, ndwi: 0.44 },
    { dlat:  0.005, dlon:  0.000, turb: 0.051, ndwi: 0.31 },
    { dlat: -0.004, dlon:  0.000, turb: 0.100, ndwi: 0.10 },
    { dlat:  0.002, dlon: -0.006, turb: 0.043, ndwi: 0.40 },
    { dlat:  0.003, dlon: -0.001, turb: 0.057, ndwi: 0.32 },
    { dlat:  0.004, dlon:  0.003, turb: 0.072, ndwi: 0.25 },
    { dlat:  0.001, dlon:  0.006, turb: 0.065, ndwi: 0.28 },
  ];

  return seed.map((s) => {
    const bga = Math.max(0, (s.ndwi - 0.05) * 0.35 + Math.random() * 0.02 - 0.01);
    const tss = Math.max(0, s.turb * 0.8 + Math.random() * 0.01 - 0.005);
    const chl = Math.max(0, bga * 0.7 + Math.random() * 0.01);
    return {
      latitude: centerLat + s.dlat,
      longitude: centerLon + s.dlon,
      ndwi_mean: s.ndwi,
      turbidity_mean: s.turb,
      bga_mean: bga,
      chl_mean: chl,
      tss_mean: tss,
    };
  });
}

export const DEMO_SATELLITE_POINTS: SatellitePoint[] = generateSatellitePoints();

// ---------------------------------------------------------------------------
// Time series — matches backend TimeSeriesPoint schema
// ---------------------------------------------------------------------------
export const DEMO_TIME_SERIES: TimeSeriesPoint[] = [
  { date: '2024-01-01', ndwi_mean: 0.380, turbidity_mean: 0.042, bga_mean: 0.115, chl_mean: 0.081, tss_mean: 0.033, cloud_cover: 8.2,  water_fraction: 0.72, ndvi_mean: 0.12, clarity_index: 0.58 },
  { date: '2024-02-01', ndwi_mean: 0.350, turbidity_mean: 0.050, bga_mean: 0.108, chl_mean: 0.075, tss_mean: 0.040, cloud_cover: 12.1, water_fraction: 0.70, ndvi_mean: 0.14, clarity_index: 0.56 },
  { date: '2024-03-01', ndwi_mean: 0.320, turbidity_mean: 0.058, bga_mean: 0.099, chl_mean: 0.069, tss_mean: 0.046, cloud_cover: 5.8,  water_fraction: 0.68, ndvi_mean: 0.17, clarity_index: 0.54 },
  { date: '2024-04-01', ndwi_mean: 0.290, turbidity_mean: 0.067, bga_mean: 0.089, chl_mean: 0.062, tss_mean: 0.053, cloud_cover: 18.4, water_fraction: 0.66, ndvi_mean: 0.22, clarity_index: 0.51 },
  { date: '2024-05-01', ndwi_mean: 0.260, turbidity_mean: 0.075, bga_mean: 0.079, chl_mean: 0.055, tss_mean: 0.060, cloud_cover: 35.2, water_fraction: 0.64, ndvi_mean: 0.28, clarity_index: 0.48 },
  { date: '2024-06-01', ndwi_mean: 0.220, turbidity_mean: 0.088, bga_mean: 0.067, chl_mean: 0.047, tss_mean: 0.070, cloud_cover: 55.1, water_fraction: 0.61, ndvi_mean: 0.33, clarity_index: 0.44 },
  { date: '2024-07-01', ndwi_mean: 0.180, turbidity_mean: 0.095, bga_mean: 0.058, chl_mean: 0.040, tss_mean: 0.076, cloud_cover: 71.3, water_fraction: 0.58, ndvi_mean: 0.38, clarity_index: 0.40 },
  { date: '2024-08-01', ndwi_mean: 0.240, turbidity_mean: 0.072, bga_mean: 0.078, chl_mean: 0.055, tss_mean: 0.057, cloud_cover: 48.6, water_fraction: 0.63, ndvi_mean: 0.31, clarity_index: 0.45 },
  { date: '2024-09-01', ndwi_mean: 0.310, turbidity_mean: 0.058, bga_mean: 0.095, chl_mean: 0.066, tss_mean: 0.046, cloud_cover: 25.4, water_fraction: 0.67, ndvi_mean: 0.24, clarity_index: 0.50 },
  { date: '2024-10-01', ndwi_mean: 0.340, turbidity_mean: 0.049, bga_mean: 0.103, chl_mean: 0.072, tss_mean: 0.039, cloud_cover: 14.7, water_fraction: 0.69, ndvi_mean: 0.18, clarity_index: 0.54 },
  { date: '2024-11-01', ndwi_mean: 0.320, turbidity_mean: 0.055, bga_mean: 0.097, chl_mean: 0.068, tss_mean: 0.044, cloud_cover: 10.2, water_fraction: 0.68, ndvi_mean: 0.15, clarity_index: 0.55 },
  { date: '2024-12-01', ndwi_mean: 0.300, turbidity_mean: 0.062, bga_mean: 0.091, chl_mean: 0.064, tss_mean: 0.050, cloud_cover: 8.9,  water_fraction: 0.67, ndvi_mean: 0.13, clarity_index: 0.57 },
];

// ---------------------------------------------------------------------------
// Current metrics — matches backend CurrentMetrics schema
// ---------------------------------------------------------------------------
export const DEMO_METRICS: CurrentMetrics = {
  ndwi_mean: 0.300,
  turbidity_mean: 0.062,
  bga_mean: 0.091,
  chl_mean: 0.064,
  tss_mean: 0.050,
  sample_count: 48,
  cloud_cover: 8.9,
  date: '2024-12-01',
  water_area_change: -4.2,
  weed_coverage_pct: 13.0,
  clarity_index: 0.57,
  silt_index: 0.050,
};

// ---------------------------------------------------------------------------
// Bathymetry (static WRI reference data, not from GEE)
// ---------------------------------------------------------------------------
export const DEMO_BATHYMETRY: BathymetryData = {
  maxDepth: 9.2,
  volume: 2.1,
  area: 1.83,
  date: '2024-09-26',
  depthZones: [
    { label: '0–2 m', percentage: 28, depth: '0-2m' },
    { label: '2–4 m', percentage: 35, depth: '2-4m' },
    { label: '4–6 m', percentage: 22, depth: '4-6m' },
    { label: '6–8 m', percentage: 11, depth: '6-8m' },
    { label: '8–9.2 m', percentage: 4, depth: '8-9.2m' },
  ],
};

// ---------------------------------------------------------------------------
// Insights
// ---------------------------------------------------------------------------
export const DEMO_INSIGHTS: InsightsData = {
  health:
    'Powai Lake is exhibiting moderate water quality with a current NDWI of 0.30, indicating measurable ' +
    'water stress compared to pre-monsoon values. Turbidity index (0.062) and BGA (0.091) are approaching ' +
    'concern thresholds, with BGA values signalling early-stage cyanobacterial proliferation — a precursor ' +
    'to harmful algal blooms. The lake experienced a notable dip in water extent during June–July 2024 ' +
    'coinciding with summer heat stress and peak runoff turbidity.',
  health_status: 'moderate',
  interventions: [
    'Phytoremediation using native aquatic macrophytes (Vallisneria, Hydrilla) at shallow southern zones where BGA > 0.10',
    'Sediment nutrient mapping followed by targeted aeration at depths 4–9 m to prevent anoxic conditions and internal phosphorus loading',
    'Install silt traps and bioswales at the 3 major storm-drain inflow points (NW and SE residential catchments)',
    'Deploy bi-monthly ASV bathymetric surveys and real-time BGA sensor buoys at the critical southern basin',
    'Commission WRI India quarterly satellite monitoring programme to track NDWI recovery toward target >0.35',
  ],
  csr_opportunity:
    'Powai Lake is an ideal CSR showcase for Mumbai-based corporates: a visible urban lake used by 2 M+ ' +
    'residents, adjacent to IIT Bombay and major tech campuses. A 3-year rejuvenation programme estimated ' +
    'at INR 4–6 Cr can document NDWI recovery from 0.30 to >0.38 via quarterly satellite reports — ' +
    'directly applicable to BRSR ESG disclosures, UN SDG 6 commitments, and employee engagement. ' +
    'WRI India offers project design, ASV monitoring, satellite certification, and annual impact reports.',
};

// ---------------------------------------------------------------------------
// Terrain-integrated volume helper (mirrors backend _terrain_volume_mcm)
// Sums (water_surface_elev - cell_elev) * cell_area for each submerged cell
// inside the lake boundary at the given water fraction.
// ---------------------------------------------------------------------------
function terrainVolumeMcm(
  elevationGrid: number[][],
  xCoords: number[],
  yCoords: number[],
  ring: [number, number][],   // GeoJSON outer ring [[lon, lat], ...]
  waterFraction: number,
): number {
  const gridRows = elevationGrid.length;
  const gridCols = elevationGrid[0]?.length ?? 0;
  if (!gridRows || !gridCols) return 0;

  function inRing(px: number, py: number): boolean {
    let inside = false;
    const n = ring.length;
    let j = n - 1;
    for (let i = 0; i < n; i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
      j = i;
    }
    return inside;
  }

  // Collect all boundary cell elevations
  const boundaryCells: Array<[number, number]> = [];
  const boundaryElevs: number[] = [];
  for (let row = 0; row < gridRows; row++) {
    for (let col = 0; col < gridCols; col++) {
      if (inRing(xCoords[col], yCoords[row])) {
        boundaryCells.push([row, col]);
        boundaryElevs.push(elevationGrid[row][col]);
      }
    }
  }
  if (!boundaryCells.length) return 0;

  // Build hypsometric curve: sort elevations to invert area-fraction → water level
  // water_fraction is an AREA fraction (% of boundary cells that are water),
  // NOT a fill-level fraction. Invert by finding the elevation at which
  // exactly water_fraction × totalCells cells are submerged.
  const totalCells = boundaryElevs.length;
  const sortedElevs = [...boundaryElevs].sort((a, b) => a - b);
  const rimElev = sortedElevs[totalCells - 1];
  const floorElev = sortedElevs[0];
  if (rimElev <= floorElev) return 0;

  const f = Math.max(0, Math.min(1, waterFraction));
  const targetSubmerged = f * totalCells;

  // Binary search: find index lo where sortedElevs[lo] is the water surface
  let lo = 0, hi = totalCells - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (mid < targetSubmerged) lo = mid + 1;
    else hi = mid;
  }
  const waterSurfaceElev = sortedElevs[lo];

  const centerLat = (yCoords[0] + yCoords[yCoords.length - 1]) / 2;
  const cellLatM = (Math.abs(yCoords[yCoords.length - 1] - yCoords[0]) / Math.max(gridRows - 1, 1)) * 110540;
  const cellLonM = (Math.abs(xCoords[xCoords.length - 1] - xCoords[0]) / Math.max(gridCols - 1, 1))
    * 111320 * Math.cos(centerLat * Math.PI / 180);
  const cellAreaM2 = cellLatM * cellLonM;

  // Integrate volume: sum depth × cell_area for all submerged boundary cells
  let totalM3 = 0;
  for (const [row, col] of boundaryCells) {
    const depth = waterSurfaceElev - elevationGrid[row][col];
    if (depth > 0) totalM3 += depth * cellAreaM2;
  }
  return Math.round((totalM3 / 1e6) * 10000) / 10000; // m³ → MCM
}

// ---------------------------------------------------------------------------
// Demo terrain data — synthetic bowl-shaped lake with realistic depth variation
// ---------------------------------------------------------------------------
function generateDemoTerrain(gridSize: number = 64): TerrainData {
  const waterSurfaceElev = 14.5; // metres ASL (Powai Lake ~14m ASL)
  const maxDepth = 4.2;

  const elevationGrid: number[][] = [];
  const bathymetryGrid: (number | null)[][] = [];

  for (let row = 0; row < gridSize; row++) {
    const elevRow: number[] = [];
    const bathyRow: (number | null)[] = [];
    for (let col = 0; col < gridSize; col++) {
      // Normalise to [-1, 1] range centred on lake
      const nx = (col / (gridSize - 1)) * 2 - 1;
      const ny = (row / (gridSize - 1)) * 2 - 1;

      // Elliptical lake shape (wider E-W than N-S for Powai)
      const rx = nx / 1.3;
      const ry = ny / 0.85;
      const r2 = rx * rx + ry * ry;

      // Bowl shape: depth peaks at centre, zero at shores
      const isWater = r2 < 0.85;

      if (isWater) {
        // Smooth parabolic bowl — no high-frequency noise
        const edgeDist = Math.max(0, 0.85 - r2) / 0.85;
        const depth = maxDepth * edgeDist * edgeDist;
        const clampedDepth = Math.max(0.1, Math.min(depth, maxDepth));
        bathyRow.push(Math.round(clampedDepth * 100) / 100);
        elevRow.push(Math.round((waterSurfaceElev - clampedDepth) * 100) / 100);
      } else {
        // Smooth gentle rise from shore — no sin spikes
        const shoreDist = Math.sqrt(r2) - Math.sqrt(0.85);
        const landElev = waterSurfaceElev + shoreDist * 4;
        elevRow.push(Math.round(landElev * 100) / 100);
        bathyRow.push(null);
      }
    }
    elevationGrid.push(elevRow);
    bathymetryGrid.push(bathyRow);
  }

  // Bounding box of Powai Lake
  const minLon = 72.898;
  const maxLon = 72.920;
  const minLat = 19.112;
  const maxLat = 19.128;

  const xCoords = Array.from({ length: gridSize }, (_, i) => minLon + (maxLon - minLon) * i / (gridSize - 1));
  const yCoords = Array.from({ length: gridSize }, (_, i) => minLat + (maxLat - minLat) * i / (gridSize - 1));

  const allElevs = elevationGrid.flat();
  const elevMin = Math.min(...allElevs);
  const elevMax = Math.max(...allElevs);

  // Build a ring from the bbox corners so terrainVolumeMcm can do boundary integration
  const ring: [number, number][] = [
    [minLon, minLat], [maxLon, minLat], [maxLon, maxLat], [minLon, maxLat], [minLon, minLat],
  ];
  const xCoordsRounded = xCoords.map((v) => Math.round(v * 1e6) / 1e6);
  const yCoordsRounded = yCoords.map((v) => Math.round(v * 1e6) / 1e6);

  // Full-capacity volume: terrain-integrated at fraction=1.0
  const volumeMcm = terrainVolumeMcm(elevationGrid, xCoordsRounded, yCoordsRounded, ring, 1.0);

  return {
    elevation_grid: elevationGrid,
    bathymetry_grid: bathymetryGrid,
    globathy_grid: bathymetryGrid,   // demo: reuse the synthetic depth grid as GLOBathy
    x_coords: xCoordsRounded,
    y_coords: yCoordsRounded,
    elevation_min: Math.round(elevMin * 100) / 100,
    elevation_max: Math.round(elevMax * 100) / 100,
    water_surface_elevation: waterSurfaceElev,
    max_depth_m: maxDepth,
    volume_estimate_mcm: volumeMcm,
  };
}

export const DEMO_TERRAIN_DATA: TerrainData = generateDemoTerrain(64);

// ---------------------------------------------------------------------------
// Demo water history — 5-year monthly data for Powai Lake
// ---------------------------------------------------------------------------
function generateDemoWaterHistory(): WaterHistoryData {
  const months: MonthlyWaterData[] = [];
  const masks: WaterMaskFrame[] = [];
  const maskGridSize = 32;

  // Reuse the demo terrain grid for proper terrain-integrated volume
  const { elevation_grid, x_coords, y_coords } = DEMO_TERRAIN_DATA;
  const minLon = 72.898, maxLon = 72.920, minLat = 19.112, maxLat = 19.128;
  const terrainRing: [number, number][] = [
    [minLon, minLat], [maxLon, minLat], [maxLon, maxLat], [minLon, maxLat], [minLon, minLat],
  ];

  // Generate 60 months (5 years) of data
  const startYear = 2020;
  for (let m = 0; m < 60; m++) {
    const year = startYear + Math.floor(m / 12);
    const month = (m % 12) + 1;
    const dateLabel = `${year}-${String(month).padStart(2, '0')}`;

    // Seasonal patterns for an Indian urban lake
    const seasonalFactor = Math.sin((month - 6) * Math.PI / 6); // peaks in winter (Jan)
    const longTermTrend = (m / 60) * 0.05; // slight improvement over 5 years
    const noise = (Math.random() - 0.5) * 0.04;

    const waterFraction = Math.max(0.45, Math.min(0.82, 0.65 + seasonalFactor * 0.12 + longTermTrend + noise));
    const waterAreaKm2 = waterFraction * 1.83;
    const ndwiMean = Math.max(0.15, Math.min(0.45, 0.28 + seasonalFactor * 0.08 + noise));
    const ndviMean = Math.max(0.08, Math.min(0.45, 0.22 - seasonalFactor * 0.1 + noise));
    const turbidity = Math.max(0.03, Math.min(0.12, 0.065 - seasonalFactor * 0.02 + noise * 0.5));
    const clarity = Math.max(0.38, Math.min(0.65, 0.52 + seasonalFactor * 0.06 - noise));
    const silt = Math.max(0.02, Math.min(0.09, 0.05 - seasonalFactor * 0.015 + noise * 0.5));

    // Terrain-integrated volume for this month's water fraction
    const volumeMcm = terrainVolumeMcm(elevation_grid, x_coords, y_coords, terrainRing, waterFraction);

    // Monsoon months (Jun–Sep) have heavy cloud cover for Indian lakes
    const monsoonCloudBase = [5, 8, 12, 18, 32, 62, 75, 58, 45, 20, 10, 6];
    const cloudNoise = (Math.random() - 0.5) * 10;
    const cloudCoverPct = Math.max(0, Math.min(95, monsoonCloudBase[month - 1] + cloudNoise));
    const lowConfidence = cloudCoverPct > 40;

    months.push({
      date: dateLabel,
      water_area_km2: Math.round(waterAreaKm2 * 1000) / 1000,
      water_fraction: Math.round(waterFraction * 10000) / 10000,
      ndwi_mean: Math.round(ndwiMean * 10000) / 10000,
      ndvi_mean: Math.round(ndviMean * 10000) / 10000,
      turbidity_mean: Math.round(turbidity * 10000) / 10000,
      clarity_index: Math.round(clarity * 10000) / 10000,
      silt_index: Math.round(silt * 10000) / 10000,
      volume_mcm: Math.round(volumeMcm * 10000) / 10000,
      cloud_cover_pct: Math.round(cloudCoverPct * 10) / 10,
      low_confidence: lowConfidence,
    });

    // Generate 32x32 water mask for this month
    const grid: number[][] = [];
    for (let row = 0; row < maskGridSize; row++) {
      const gridRow: number[] = [];
      for (let col = 0; col < maskGridSize; col++) {
        const nx = (col / (maskGridSize - 1)) * 2 - 1;
        const ny = (row / (maskGridSize - 1)) * 2 - 1;
        const rx = nx / 1.3;
        const ry = ny / 0.85;
        const r2 = rx * rx + ry * ry;
        // Water threshold varies by water fraction
        const threshold = 0.85 * (waterFraction / 0.72);
        gridRow.push(r2 < threshold ? 1.0 : 0.0);
      }
      grid.push(gridRow);
    }

    masks.push({ date: dateLabel, water_fraction_grid: grid });
  }

  const areas = months.map((m) => m.water_area_km2);
  const maxArea = Math.max(...areas);
  const minArea = Math.min(...areas);
  const areaChangePct = ((areas[areas.length - 1] - areas[0]) / areas[0]) * 100;
  const avgWeed = months.reduce((a, b) => a + b.ndvi_mean, 0) / months.length * 100;
  const volumes = months.map((m) => m.volume_mcm ?? 0).filter((v) => v > 0);
  const maxVolume = volumes.length ? Math.max(...volumes) : null;
  const minVolume = volumes.length ? Math.min(...volumes) : null;

  return {
    monthly_data: months,
    water_masks: masks,
    summary: {
      max_area_km2: Math.round(maxArea * 1000) / 1000,
      min_area_km2: Math.round(minArea * 1000) / 1000,
      area_change_pct: Math.round(areaChangePct * 100) / 100,
      avg_weed_coverage_pct: Math.round(avgWeed * 100) / 100,
      trend: areaChangePct > 2 ? 'improving' : areaChangePct < -2 ? 'degrading' : 'stable',
      max_volume_mcm: maxVolume !== null ? Math.round(maxVolume * 10000) / 10000 : null,
      min_volume_mcm: minVolume !== null ? Math.round(minVolume * 10000) / 10000 : null,
    },
  };
}

export const DEMO_WATER_HISTORY: WaterHistoryData = generateDemoWaterHistory();

// ---------------------------------------------------------------------------
// Full mock analysis response (matches backend AnalyzeResponse schema exactly)
// ---------------------------------------------------------------------------
export const mockAnalysisResponse = {
  available_dates: DEMO_AVAILABLE_DATES,
  time_series: DEMO_TIME_SERIES,
  current_metrics: DEMO_METRICS,
  insights: DEMO_INSIGHTS,
};
