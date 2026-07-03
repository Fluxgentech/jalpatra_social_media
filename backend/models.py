from pydantic import BaseModel
from typing import Any, Optional


class AnalyzeRequest(BaseModel):
    geojson: dict[str, Any]
    lake_name: str
    start_date: str = ""
    end_date: str = ""


class TimeSeriesPoint(BaseModel):
    date: str
    ndwi_mean: float
    bga_mean: float
    chl_mean: float
    turbidity_mean: float
    tss_mean: float
    cloud_cover: float
    water_fraction: Optional[float] = None


class CurrentMetrics(BaseModel):
    ndwi_mean: float
    turbidity_mean: float
    bga_mean: float
    chl_mean: float
    tss_mean: float
    sample_count: int
    cloud_cover: float
    date: str
    water_area_change: Optional[float] = None
    weed_coverage_pct: Optional[float] = None
    clarity_index: Optional[float] = None
    silt_index: Optional[float] = None


class InsightsData(BaseModel):
    health: str
    health_status: str
    interventions: list[str]
    csr_opportunity: str


class TileLayer(BaseModel):
    tile_url: str
    date: str
    viz: str


class TileUrlRequest(BaseModel):
    geojson: dict[str, Any]
    viz: str = "truecolor"  # truecolor | ndwi | turbidity | ndvi | weed


class SampledPoint(BaseModel):
    latitude: float
    longitude: float
    ndwi_mean: float
    turbidity_mean: float
    bga_mean: float
    chl_mean: float
    tss_mean: float


class AnalyzeResponse(BaseModel):
    available_dates: list[str]
    time_series: list[TimeSeriesPoint]
    current_metrics: CurrentMetrics
    insights: InsightsData
    tile_layers: Optional[dict[str, TileLayer]] = None
    sampled_points: Optional[list[SampledPoint]] = None


# ---------------------------------------------------------------------------
# Validate point
# ---------------------------------------------------------------------------

class ValidatePointRequest(BaseModel):
    lat: float
    lon: float


class ValidatePointResponse(BaseModel):
    is_water: bool
    water_type: str
    ndwi_value: float
    jrc_occurrence: Optional[float] = None
    suggested_name: str


# ---------------------------------------------------------------------------
# Extract boundary
# ---------------------------------------------------------------------------

class ExtractBoundaryRequest(BaseModel):
    lat: float
    lon: float
    buffer_percent: float = 20.0


class ExtractBoundaryResponse(BaseModel):
    geojson: dict[str, Any]
    area_km2: float
    centroid: list[float]  # [lat, lon]
    bbox: list[float]      # [minLat, minLon, maxLat, maxLon]


# ---------------------------------------------------------------------------
# Terrain / bathymetry
# ---------------------------------------------------------------------------

class TerrainRequest(BaseModel):
    geojson: dict[str, Any]
    grid_size: int = 64


class HypsometricPoint(BaseModel):
    """One point on the area-elevation-volume curve for a lake basin."""
    elevation_m: float       # water surface elevation (m ASL)
    area_km2: float          # water surface area at this level
    volume_mcm: float        # cumulative volume from floor to this level


class TerrainResponse(BaseModel):
    elevation_grid: list[list[float]]
    bathymetry_grid: Optional[list[list[Optional[float]]]] = None
    x_coords: list[float]
    y_coords: list[float]
    elevation_min: float
    elevation_max: float
    water_surface_elevation: float
    max_depth_m: float
    volume_estimate_mcm: float
    # New: GLOBathy-derived depth grid and hypsometric curve
    globathy_grid: Optional[list[list[Optional[float]]]] = None  # GLOBathy depth (m) at each grid cell
    hypsometric_curve: Optional[list[HypsometricPoint]] = None   # area-elevation-volume lookup table
    bathymetry_source: Optional[str] = None  # "globathy" | "stumpf" | "none"


# ---------------------------------------------------------------------------
# Water history
# ---------------------------------------------------------------------------

class WaterHistoryRequest(BaseModel):
    geojson: dict[str, Any]
    years: int = 5
    base_volume_mcm: Optional[float] = None  # fallback when no hypsometric curve
    # Terrain grid fields — passed from the terrain endpoint for volume integration
    elevation_grid: Optional[list[list[float]]] = None   # grid_size x grid_size DEM values
    x_coords: Optional[list[float]] = None               # longitude array
    y_coords: Optional[list[float]] = None               # latitude array
    # Hypsometric curve — preferred for volume (from GLOBathy in terrain endpoint)
    hypsometric_curve: Optional[list[dict]] = None       # [{elevation_m, area_km2, volume_mcm}]


class MonthlyWaterData(BaseModel):
    date: str                     # "YYYY-MM"
    water_area_km2: float
    water_fraction: float
    ndwi_mean: float
    ndvi_mean: float              # weed coverage proxy
    turbidity_mean: float
    clarity_index: float          # B2/(B2+B4)
    silt_index: float             # TSS proxy
    volume_mcm: Optional[float] = None            # estimated water volume in MCM
    cloud_cover_pct: Optional[float] = None       # CLOUDY_PIXEL_PERCENTAGE of best image
    low_confidence: Optional[bool] = None         # True when cloud_cover_pct > 40%
    water_surface_elev_m: Optional[float] = None  # ICESat-2 measured surface elevation (m ASL)
    elev_source: Optional[str] = None             # "icesat2" | "swot" | "ndwi_derived"


class WaterMaskFrame(BaseModel):
    date: str
    water_fraction_grid: list[list[float]]  # 32x32


class WaterHistorySummary(BaseModel):
    max_area_km2: float
    min_area_km2: float
    area_change_pct: float
    avg_weed_coverage_pct: float
    trend: str  # "improving" | "degrading" | "stable"
    max_volume_mcm: Optional[float] = None
    min_volume_mcm: Optional[float] = None


class WaterHistoryResponse(BaseModel):
    monthly_data: list[MonthlyWaterData]
    water_masks: list[WaterMaskFrame]
    summary: WaterHistorySummary
