"""
Terrain and bathymetry service.
Handles DEM extraction (Copernicus GLO-30), satellite bathymetry (Stumpf log-linear),
and water history from JRC Monthly History dataset.
"""

import math
import os
import json
from datetime import datetime, timedelta
from typing import Optional

import numpy as np


# ---------------------------------------------------------------------------
# Hypsometric curve helpers
# ---------------------------------------------------------------------------

def _build_hypsometric_curve(
    globathy_grid: list[list[float | None]],
    x_coords: list[float],
    y_coords: list[float],
    water_surface_elevation: float,
    n_levels: int = 20,
) -> list[dict]:
    """
    Build an area-elevation-volume lookup table from the GLOBathy depth grid.

    GLOBathy gives depth below the water surface at each pixel.
    Floor elevation at each cell = water_surface_elevation - depth.

    For n_levels evenly-spaced water levels between floor and surface:
      - area_km2   = # cells where floor_elev <= water_level × cell_area
      - volume_mcm = Σ (water_level - floor_elev) × cell_area  for those cells

    Returns list of {elevation_m, area_km2, volume_mcm} sorted ascending by elevation.
    """
    grid_rows = len(globathy_grid)
    grid_cols = len(globathy_grid[0]) if grid_rows else 0
    if not grid_rows or not grid_cols:
        return []

    center_lat = (y_coords[0] + y_coords[-1]) / 2
    cell_lat_m = abs(y_coords[-1] - y_coords[0]) / max(grid_rows - 1, 1) * 110540.0
    cell_lon_m = abs(x_coords[-1] - x_coords[0]) / max(grid_cols - 1, 1) * 111320.0 * math.cos(math.radians(center_lat))
    cell_area_m2 = cell_lat_m * cell_lon_m
    cell_area_km2 = cell_area_m2 / 1e6

    # Compute floor elevation for every valid cell
    floor_elevs: list[float] = []
    for row in range(grid_rows):
        for col in range(grid_cols):
            d = globathy_grid[row][col]
            if d is not None and d > 0:
                floor_elevs.append(water_surface_elevation - d)

    if not floor_elevs:
        return []

    min_floor = min(floor_elevs)
    max_floor = max(floor_elevs)  # = rim, where depth ≈ 0

    curve = []
    for i in range(n_levels + 1):
        level = min_floor + (max_floor - min_floor) * i / n_levels
        wet_cells = [e for e in floor_elevs if e <= level]
        area = len(wet_cells) * cell_area_km2
        volume_m3 = sum(level - e for e in wet_cells) * cell_area_m2
        volume_mcm = volume_m3 / 1e6
        curve.append({
            "elevation_m": round(level, 3),
            "area_km2": round(area, 6),
            "volume_mcm": round(volume_mcm, 6),
        })

    return curve


def _hypsometric_volume(
    hypsometric_curve: list[dict],
    water_area_km2: float,
) -> float | None:
    """
    Look up volume from the hypsometric curve given the observed water area.

    The curve maps elevation → area. We invert: given area, interpolate to
    find volume. This is the physically correct path:
      NDWI area (satellite) → elevation (via curve) → volume (via curve)
    """
    if not hypsometric_curve or water_area_km2 <= 0:
        return None

    max_area = hypsometric_curve[-1]["area_km2"]
    if max_area <= 0:
        return None

    # Clamp to curve range
    water_area_km2 = max(0.0, min(water_area_km2, max_area))

    # Find the two bracketing points and interpolate
    for i in range(1, len(hypsometric_curve)):
        lo = hypsometric_curve[i - 1]
        hi = hypsometric_curve[i]
        if lo["area_km2"] <= water_area_km2 <= hi["area_km2"]:
            if hi["area_km2"] == lo["area_km2"]:
                return round(hi["volume_mcm"], 4)
            t = (water_area_km2 - lo["area_km2"]) / (hi["area_km2"] - lo["area_km2"])
            volume = lo["volume_mcm"] + t * (hi["volume_mcm"] - lo["volume_mcm"])
            return round(volume, 4)

    # If above the last point, return max volume
    return round(hypsometric_curve[-1]["volume_mcm"], 4)


def _hypsometric_elevation(
    hypsometric_curve: list[dict],
    water_area_km2: float,
) -> float | None:
    """Invert the hypsometric curve: area → elevation (m ASL)."""
    if not hypsometric_curve or water_area_km2 <= 0:
        return None

    max_area = hypsometric_curve[-1]["area_km2"]
    water_area_km2 = max(0.0, min(water_area_km2, max_area))

    for i in range(1, len(hypsometric_curve)):
        lo = hypsometric_curve[i - 1]
        hi = hypsometric_curve[i]
        if lo["area_km2"] <= water_area_km2 <= hi["area_km2"]:
            if hi["area_km2"] == lo["area_km2"]:
                return round(hi["elevation_m"], 2)
            t = (water_area_km2 - lo["area_km2"]) / (hi["area_km2"] - lo["area_km2"])
            elev = lo["elevation_m"] + t * (hi["elevation_m"] - lo["elevation_m"])
            return round(elev, 2)

    return round(hypsometric_curve[-1]["elevation_m"], 2)


# ---------------------------------------------------------------------------
# ICESat-2 ATL13 water surface elevation
# ---------------------------------------------------------------------------

def _icesat2_water_level(
    geometry,
    ee,
    year: int,
    month: int,
) -> float | None:
    """
    Query ICESat-2 ATL13 (inland water surface height) for a lake geometry
    during a given month. Returns median water surface elevation in metres ASL,
    or None if no passes are available for that month.

    Dataset: NASA/NSIDC/0787/V7 (ICESat-2 ATL13 v7 in GEE)
    Each feature has 'h_ortho' = orthometric height of the water surface.
    """
    try:
        start = f"{year}-{month:02d}-01"
        end_month = month + 1 if month < 12 else 1
        end_year = year if month < 12 else year + 1
        end = f"{end_year}-{end_month:02d}-01"

        atl13 = (
            ee.FeatureCollection("NASA/NSIDC/0787/V7")
            .filterBounds(geometry)
            .filterDate(start, end)
        )

        count = atl13.size().getInfo()
        if count == 0:
            return None

        # Median h_ortho across all photon returns over the lake this month
        stats = atl13.aggregate_stats("h_ortho")
        info = stats.getInfo()
        median_h = info.get("mean")  # aggregate_stats gives mean/min/max/std
        if median_h is None:
            return None
        return round(float(median_h), 3)
    except Exception:
        return None


# ---------------------------------------------------------------------------
# Legacy terrain-volume helper (fallback when no hypsometric curve)
# ---------------------------------------------------------------------------

def _terrain_volume_mcm(
    elevation_grid: list[list[float]],
    x_coords: list[float],
    y_coords: list[float],
    geojson: dict,
    water_fraction: float,
) -> float:
    """
    Compute lake water volume in MCM using the hypsometric curve.

    Key distinction:
      water_fraction (from NDWI) = AREA fraction — what % of boundary cells
      are detected as water. This is NOT the same as fill level.

    Method:
    1. Build boundary mask and collect all cell elevations inside boundary.
    2. Sort elevations to build the hypsometric curve:
       at each candidate water level, what fraction of cells are submerged?
    3. Invert the curve: find the water surface elevation that produces the
       observed area fraction (binary search on sorted elevations).
    4. Integrate volume at that water level: Σ (water_surface - cell_elev)
       × cell_area for all submerged cells.

    This correctly handles bowl-shaped basins where equal area steps near the
    shallow margins correspond to much smaller volume increments than the
    same area steps near the deep centre.
    """
    grid_rows = len(elevation_grid)
    grid_cols = len(elevation_grid[0]) if grid_rows else 0
    if grid_rows == 0 or grid_cols == 0:
        return 0.0

    # Build boundary mask via ray-casting
    ring = None
    try:
        feats = geojson.get("features") or []
        if feats:
            coords = feats[0]["geometry"]["coordinates"]
            ring = coords[0] if isinstance(coords[0][0], (list, tuple)) else coords
        else:
            ring = geojson["geometry"]["coordinates"][0]
    except (KeyError, IndexError, TypeError):
        pass

    def in_ring(px: float, py: float) -> bool:
        if ring is None:
            return True
        inside = False
        n = len(ring)
        j = n - 1
        for i in range(n):
            xi, yi = ring[i][0], ring[i][1]
            xj, yj = ring[j][0], ring[j][1]
            if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi) + xi):
                inside = not inside
            j = i
        return inside

    # Collect elevations of all boundary cells
    boundary_elevs: list[float] = []
    boundary_cells: list[tuple[int, int]] = []
    for row in range(grid_rows):
        for col in range(grid_cols):
            if in_ring(x_coords[col], y_coords[row]):
                boundary_elevs.append(elevation_grid[row][col])
                boundary_cells.append((row, col))

    if not boundary_elevs:
        return 0.0

    total_cells = len(boundary_elevs)
    sorted_elevs = sorted(boundary_elevs)  # ascending — lowest = deepest part of basin
    floor_elev = sorted_elevs[0]
    rim_elev = sorted_elevs[-1]

    if rim_elev <= floor_elev:
        return 0.0

    # Invert hypsometric curve:
    # water_fraction = (# cells with elev < water_surface) / total_cells
    # → find water_surface such that this equals the observed water_fraction.
    # Since sorted_elevs is sorted, we can use binary search:
    # the index where elev > water_surface gives the submerged count.
    f = max(0.0, min(1.0, water_fraction))
    target_submerged = f * total_cells

    # Binary search for water_surface_elev in sorted_elevs
    lo, hi = 0, total_cells - 1
    while lo < hi:
        mid = (lo + hi) // 2
        # Count how many cells are below sorted_elevs[mid]
        submerged_at_mid = mid  # cells 0..mid-1 all have elev <= sorted_elevs[mid]
        if submerged_at_mid < target_submerged:
            lo = mid + 1
        else:
            hi = mid
    water_surface_elev = sorted_elevs[lo]

    # Cell area in m²
    center_lat = (y_coords[0] + y_coords[-1]) / 2
    cell_lat_m = abs(y_coords[-1] - y_coords[0]) / max(grid_rows - 1, 1) * 110540.0
    cell_lon_m = abs(x_coords[-1] - x_coords[0]) / max(grid_cols - 1, 1) * 111320.0 * math.cos(math.radians(center_lat))
    cell_area_m2 = cell_lat_m * cell_lon_m

    # Integrate: sum depth × cell_area for all submerged boundary cells
    total_volume_m3 = 0.0
    for row, col in boundary_cells:
        depth = water_surface_elev - elevation_grid[row][col]
        if depth > 0:
            total_volume_m3 += depth * cell_area_m2

    return round(total_volume_m3 / 1e6, 4)  # m³ → MCM


def _get_ee():
    """Return initialised ee module."""
    from services.satellite import _get_ee as satellite_get_ee
    return satellite_get_ee()


def _add_indices(img, ee):
    """Delegate to satellite.add_indices so terrain.py doesn't duplicate the band math."""
    from services.satellite import add_indices
    return add_indices(img, ee)


def _geojson_to_ee_geometry(boundary_geojson: dict, ee):
    """Convert GeoJSON FeatureCollection to EE Geometry."""
    import geemap
    fc = geemap.geojson_to_ee(boundary_geojson)
    return fc.geometry()


def _geojson_bbox(geojson: dict) -> tuple[float, float, float, float]:
    """Extract bounding box from GeoJSON FeatureCollection."""
    lons, lats = [], []
    for feature in geojson.get("features", []):
        geom = feature.get("geometry", {})
        coords_list = _flatten_coords(geom)
        for lon, lat in coords_list:
            lons.append(lon)
            lats.append(lat)
    if not lons:
        raise ValueError("Empty GeoJSON — no coordinates found")
    return (min(lats), min(lons), max(lats), max(lons))


def _flatten_coords(geometry: dict) -> list[tuple[float, float]]:
    """Flatten coordinates from any GeoJSON geometry."""
    gtype = geometry.get("type", "")
    coords = geometry.get("coordinates", [])
    result = []
    if gtype == "Point":
        result.append((coords[0], coords[1]))
    elif gtype in ("LineString", "MultiPoint"):
        for c in coords:
            result.append((c[0], c[1]))
    elif gtype in ("Polygon", "MultiLineString"):
        for ring in coords:
            for c in ring:
                result.append((c[0], c[1]))
    elif gtype == "MultiPolygon":
        for polygon in coords:
            for ring in polygon:
                for c in ring:
                    result.append((c[0], c[1]))
    return result


def _check_nominatim_water(lat: float, lon: float) -> tuple[bool, str]:
    """
    Reverse-geocode via Nominatim to see if the clicked point is tagged as water.
    Returns (is_water, suggested_name).
    """
    import requests

    WATER_CLASSES = {"water", "waterway", "natural"}
    WATER_TYPES = {
        "water", "lake", "reservoir", "river", "stream", "canal", "pond",
        "lagoon", "bay", "coastline", "wetland", "marsh", "oxbow",
        "drinking_water", "swimming_pool",
    }
    WATER_CATEGORIES = {
        "lake", "reservoir", "river", "stream", "canal", "pond",
        "lagoon", "bay", "wetland", "water", "waterway",
    }

    try:
        res = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={"lat": lat, "lon": lon, "format": "json", "zoom": 16},
            headers={"User-Agent": "WRI-LakeIntelligence/2.0"},
            timeout=8,
        )
        res.raise_for_status()
        data = res.json()
    except Exception:
        return False, ""

    osm_class = data.get("class", "").lower()
    osm_type = data.get("type", "").lower()
    category = data.get("addresstype", "").lower()
    display = data.get("display_name", "")
    name = display.split(",")[0].strip() if display else ""

    is_water = (
        osm_class in WATER_CLASSES
        or osm_type in WATER_TYPES
        or category in WATER_CATEGORIES
    )
    return is_water, name


def _check_overpass_water(lat: float, lon: float) -> tuple[bool, str]:
    """
    Query Overpass for any water-tagged OSM element at this point.
    Returns (is_water, suggested_name).
    """
    import requests

    query = f"""
[out:json][timeout:10];
(
  way["natural"="water"](around:100,{lat},{lon});
  relation["natural"="water"](around:100,{lat},{lon});
  way["water"](around:100,{lat},{lon});
  relation["water"](around:100,{lat},{lon});
  way["landuse"="reservoir"](around:100,{lat},{lon});
  relation["landuse"="reservoir"](around:100,{lat},{lon});
  way["waterway"](around:100,{lat},{lon});
  relation["waterway"](around:100,{lat},{lon});
);
out tags 1;
"""
    try:
        res = requests.post(
            "https://overpass-api.de/api/interpreter",
            data=query,
            timeout=12,
        )
        res.raise_for_status()
        if "json" not in res.headers.get("content-type", ""):
            return False, ""
        elements = res.json().get("elements", [])
    except Exception:
        return False, ""

    if not elements:
        return False, ""

    # Return name from first matched element
    tags = elements[0].get("tags", {})
    name = tags.get("name", "Lake / Reservoir")
    return True, name


def validate_water_point(lat: float, lon: float) -> dict:
    """
    Validate whether a clicked point is on a water body using four independent sources.

    Key accuracy improvement over single-pixel sampling:
    - GEE signals are computed over a 200m buffer around the click, using median
      reduction across all pixels in that area. This eliminates single-pixel noise
      from shore edges, cloud shadows, and misaligned pixel grids.
    - JRC uses max occurrence in the buffer (if any pixel nearby is persistently
      water, the click is near a water body).
    - OSM Overpass searches up to 200m around the click for water polygons.
    - NDWI uses a median composite over the last 12 months (not just the least
      cloudy single image) so seasonal clouds don't kill the signal.
    """
    import concurrent.futures

    ee = _get_ee()
    point = ee.Geometry.Point([lon, lat])

    # 200m buffer — large enough to capture the water body even if click is near shore,
    # small enough to not bleed into adjacent land for small ponds
    buffer = point.buffer(200)

    end_dt = datetime.utcnow()

    # --- Source 1: NDWI sampled at 5m scale across 200m buffer ---
    # We sample multiple pixels at 5–10m resolution across the buffer area,
    # then use the median and max. This is far more accurate than a single
    # pixel because:
    #   - A shore-edge click lands on mixed land/water pixels — median
    #     across the buffer votes correctly even if the exact click pixel is land
    #   - Cloud-contaminated pixels are outliers — median ignores them
    #   - Turbid/silty water (low NDWI) shows up in max even if median is low
    ndwi_median = None
    ndwi_max = None
    ndwi_pct_positive = None  # fraction of pixels with NDWI > 0 in buffer
    try:
        start_dt = end_dt - timedelta(days=365)
        s2_col = (
            ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
            .filterBounds(buffer)
            .filterDate(start_dt.strftime("%Y-%m-%d"), end_dt.strftime("%Y-%m-%d"))
            .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 60))
            .map(lambda img: img.normalizedDifference(["B3", "B8"]).rename("NDWI"))
        )
        if s2_col.size().getInfo() > 0:
            # Median composite across all cloud-filtered images in the year
            median_img = s2_col.median()
            max_img = s2_col.max()

            # Sample at 5m scale — Sentinel-2 native is 10m but GEE resamples
            # bilinearly, giving sub-pixel accuracy at 5m without introducing
            # spatial aliasing artifacts
            stats = median_img.reduceRegion(
                reducer=ee.Reducer.median().combine(
                    ee.Reducer.max(), sharedInputs=True
                ).combine(
                    ee.Reducer.mean(), sharedInputs=True
                ),
                geometry=buffer,
                scale=5,          # 5m sampling — multiple points per pixel
                maxPixels=1e7,
                bestEffort=True,
            )
            ndwi_median = stats.get("NDWI_median").getInfo()
            ndwi_max    = stats.get("NDWI_max").getInfo()
            ndwi_mean   = stats.get("NDWI_mean").getInfo()

            # Fraction of buffer pixels that are water-positive (NDWI > 0)
            # A lake click should have >30% of the 200m buffer as water
            water_mask = median_img.gt(0)
            frac_stats = water_mask.reduceRegion(
                reducer=ee.Reducer.mean(),
                geometry=buffer,
                scale=5,
                maxPixels=1e7,
                bestEffort=True,
            )
            ndwi_pct_positive = frac_stats.get("NDWI").getInfo()  # 0.0–1.0
    except Exception:
        ndwi_median = None
        ndwi_max = None
        ndwi_pct_positive = None

    # --- Source 2: JRC sampled at 10m scale across buffer ---
    # JRC native resolution is 30m. Sampling at 10m gives ~120 sample points
    # in a 200m buffer instead of ~14 at 30m — much more robust.
    jrc_max = 0
    jrc_mean = 0
    jrc_pct_water = None  # fraction of buffer historically wet
    try:
        jrc = ee.Image("JRC/GSW1_4/GlobalSurfaceWater").select("occurrence")
        jrc_stats = jrc.reduceRegion(
            reducer=ee.Reducer.max().combine(
                ee.Reducer.mean(), sharedInputs=True
            ),
            geometry=buffer,
            scale=10,         # 10m — oversamples JRC's 30m but catches more pixels
            maxPixels=1e7,
            bestEffort=True,
        )
        jrc_max  = jrc_stats.get("occurrence_max").getInfo()  or 0
        jrc_mean = jrc_stats.get("occurrence_mean").getInfo() or 0

        # Fraction of buffer pixels with JRC occurrence > 20
        wet_mask = jrc.gt(20)
        wet_frac = wet_mask.reduceRegion(
            reducer=ee.Reducer.mean(),
            geometry=buffer,
            scale=10,
            maxPixels=1e7,
            bestEffort=True,
        )
        jrc_pct_water = wet_frac.get("occurrence").getInfo()  # 0.0–1.0
    except Exception:
        jrc_max = 0
        jrc_mean = 0
        jrc_pct_water = None

    # --- Source 3 & 4: OSM (run in parallel) ---
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        nom_future = executor.submit(_check_nominatim_water, lat, lon)
        ovp_future = executor.submit(_check_overpass_water, lat, lon)
        is_water_nominatim, nom_name = nom_future.result()
        is_water_overpass, ovp_name = ovp_future.result()

    # --- Decision logic using area-based signals ---
    #
    # Each signal now represents a summary across ~100+ pixels in the 200m buffer,
    # not a single noisy pixel. Thresholds are therefore more meaningful:
    #
    # NDWI median > 0.05  → majority of the buffer area has water spectral signature
    # NDWI max > 0.2      → at least some pixels strongly water (lake edge clicks)
    # NDWI pct > 0.25     → >25% of buffer pixels are NDWI-positive (partial overlap is fine)
    is_water_ndwi = (
        (ndwi_median is not None and ndwi_median > 0.05)
        or (ndwi_max    is not None and ndwi_max    > 0.2)
        or (ndwi_pct_positive is not None and ndwi_pct_positive > 0.25)
    )

    # JRC max > 30        → some pixels in buffer were water 30%+ of the time historically
    # JRC mean > 10       → average occurrence across buffer area
    # JRC pct > 0.1       → >10% of buffer pixels have ever been wet
    is_water_jrc = (
        (jrc_max       is not None and jrc_max  > 30)
        or (jrc_mean   is not None and jrc_mean > 10)
        or (jrc_pct_water is not None and jrc_pct_water > 0.1)
    )

    is_water_osm = is_water_nominatim or is_water_overpass

    # Decision logic — ordered by signal reliability:
    #
    # JRC is a 30-year Landsat archive. If JRC max > 50, the location has been
    # water more than half the time over three decades. This is definitive —
    # no single cloudy Sentinel-2 image can contradict it.
    if jrc_max is not None and jrc_max > 50:
        is_water = True
    # JRC max 30–50 + any other signal → water
    elif is_water_jrc and (is_water_ndwi or is_water_osm):
        is_water = True
    # Strong NDWI median alone (new reservoir not yet in JRC or OSM)
    elif ndwi_median is not None and ndwi_median > 0.3:
        is_water = True
    # All three other signals agree (belt-and-suspenders)
    elif is_water_ndwi and is_water_osm:
        is_water = True
    else:
        is_water = False

    # Water type — use JRC max occurrence across the buffer
    water_type = "unknown"
    if is_water:
        if jrc_max > 80:
            water_type = "permanent_water"
        elif jrc_max > 30:
            water_type = "seasonal_water"
        else:
            water_type = "ephemeral_water"

    # Log signal summary for debugging
    import logging
    logging.getLogger(__name__).info(
        "validate_water_point lat=%.4f lon=%.4f | "
        "ndwi_median=%.3f ndwi_max=%.3f ndwi_pct=%.2f | "
        "jrc_max=%.1f jrc_mean=%.1f jrc_pct=%.2f | "
        "osm_nominatim=%s osm_overpass=%s | is_water=%s",
        lat, lon,
        ndwi_median or 0, ndwi_max or 0, ndwi_pct_positive or 0,
        jrc_max, jrc_mean, jrc_pct_water or 0,
        is_water_nominatim, is_water_overpass,
        is_water,
    )

    suggested_name = (
        ovp_name or nom_name or ("Lake / Reservoir" if is_water else "Land")
    )

    return {
        "is_water": is_water,
        "water_type": water_type,
        "ndwi_value": round(float(ndwi_median), 4) if ndwi_median is not None else 0.0,
        "jrc_occurrence": round(float(jrc_max), 1) if jrc_max is not None else 0.0,
        "suggested_name": suggested_name,
    }


def _boundary_from_osm(lat: float, lon: float) -> Optional[dict]:
    """
    Try to get water body boundary from OpenStreetMap via Overpass API.
    Looks for natural=water or waterway=* polygons containing the clicked point.
    Returns raw GeoJSON geometry dict or None.
    """
    import requests

    # Query: find any OSM way/relation tagged as water that contains this point
    query = f"""
[out:json][timeout:15];
(
  way["natural"="water"](around:500,{lat},{lon});
  relation["natural"="water"](around:500,{lat},{lon});
  way["water"](around:500,{lat},{lon});
  relation["water"](around:500,{lat},{lon});
  way["landuse"="reservoir"](around:500,{lat},{lon});
  relation["landuse"="reservoir"](around:500,{lat},{lon});
);
out body geom;
"""
    try:
        res = requests.post(
            "https://overpass-api.de/api/interpreter",
            data=query,
            timeout=20,
        )
        res.raise_for_status()
        # Overpass sometimes returns XML error page instead of JSON when busy
        content_type = res.headers.get("content-type", "")
        if "json" not in content_type:
            return None
        data = res.json()
    except Exception:
        return None

    elements = data.get("elements", [])
    if not elements:
        return None

    def _point_in_polygon(px: float, py: float, ring: list) -> bool:
        """Ray-casting point-in-polygon test."""
        inside = False
        n = len(ring)
        j = n - 1
        for i in range(n):
            xi, yi = ring[i][0], ring[i][1]
            xj, yj = ring[j][0], ring[j][1]
            if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi + 1e-12) + xi):
                inside = not inside
            j = i
        return inside

    def _polygon_area_deg2(ring: list) -> float:
        """Shoelace formula — returns area in degrees² (just for filtering, not real m²)."""
        n = len(ring)
        area = 0.0
        for i in range(n):
            j = (i + 1) % n
            area += ring[i][0] * ring[j][1]
            area -= ring[j][0] * ring[i][1]
        return abs(area) / 2.0

    # Minimum area threshold: ~0.5 ha at equator ≈ 4e-8 deg²  (filters out canals/ditches)
    MIN_AREA_DEG2 = 4e-8

    containing = []   # polygons that actually contain the click point
    candidates = []   # all valid polygons (fallback)

    for el in elements:
        geom = el.get("geometry", [])
        if not geom:
            continue

        coords = [[g["lon"], g["lat"]] for g in geom]
        if len(coords) < 3:
            continue

        if coords[0] != coords[-1]:
            coords.append(coords[0])

        area = _polygon_area_deg2(coords)
        if area < MIN_AREA_DEG2:
            continue  # skip slivers and canals

        c_lon = sum(c[0] for c in coords) / len(coords)
        c_lat = sum(c[1] for c in coords) / len(coords)
        dist = math.sqrt((c_lon - lon) ** 2 + (c_lat - lat) ** 2)

        entry = {
            "type": "Polygon",
            "coordinates": [coords],
            "name": el.get("tags", {}).get("name", ""),
            "water_type": el.get("tags", {}).get("natural")
                or el.get("tags", {}).get("water")
                or el.get("tags", {}).get("landuse", "water"),
            "_area": area,
            "_dist": dist,
        }

        candidates.append(entry)
        if _point_in_polygon(lon, lat, coords):
            containing.append(entry)

    if not candidates:
        return None

    # Prefer polygons that actually contain the click; among those, pick largest
    pool = containing if containing else candidates
    best = max(pool, key=lambda e: e["_area"])

    # Clean up internal keys before returning
    best.pop("_area", None)
    best.pop("_dist", None)
    return best


def _boundary_from_jrc(lat: float, lon: float, buffer_percent: float) -> dict:
    """
    Fallback: extract water boundary from JRC Global Surface Water (occurrence > 50%).
    Much cleaner than NDWI thresholding — pre-validated global dataset.
    """
    ee = _get_ee()
    center = ee.Geometry.Point([lon, lat])
    search_area = center.buffer(3000)

    # JRC permanent water: occurrence > 50% means water is present >50% of the time
    jrc = ee.Image("JRC/GSW1_4/GlobalSurfaceWater").select("occurrence")
    water_mask = jrc.gt(50).selfMask()

    # Morphological close to fill gaps (islands, weeds causing holes in polygon)
    water_mask = water_mask.focal_max(radius=60, units="meters").focal_min(radius=60, units="meters")

    vectors = water_mask.reduceToVectors(
        geometry=search_area,
        scale=30,
        geometryType="polygon",
        eightConnected=True,
        maxPixels=1e8,
        bestEffort=True,
    )

    # Pick polygon containing the click, or largest nearby
    containing = vectors.filterBounds(center)
    if containing.size().getInfo() > 0:
        def add_area(feat):
            return feat.set("poly_area", feat.geometry().area(maxError=1))
        containing = containing.map(add_area)
        best = containing.sort("poly_area", False).first()
    elif vectors.size().getInfo() > 0:
        def add_dist(feat):
            return feat.set("dist", feat.geometry().distance(center, maxError=1))
        vectors = vectors.map(add_dist)
        best = vectors.sort("dist").first()
    else:
        raise ValueError("No water body found at this location in JRC Global Surface Water dataset. Try clicking directly on the water surface.")

    geom = best.geometry()
    area_m2 = geom.area(maxError=1).getInfo()
    equiv_radius = math.sqrt(area_m2 / math.pi)
    buffer_m = equiv_radius * (buffer_percent / 100.0)
    return geom.buffer(buffer_m, maxError=1).simplify(20)


def extract_water_boundary(lat: float, lon: float, buffer_percent: float = 15.0) -> dict:
    """
    Extract water body boundary.
    Strategy (in order):
      1. OpenStreetMap Overpass — curated named polygon, most accurate
      2. JRC Global Surface Water — pre-validated permanent water mask
    Returns GeoJSON FeatureCollection with boundary polygon.
    """
    source = "unknown"
    water_name = ""
    final_geom_dict = None

    # --- Strategy 1: OSM ---
    osm = _boundary_from_osm(lat, lon)
    if osm:
        source = "osm"
        water_name = osm.get("name", "")
        coords = osm["coordinates"]

        # OSM polygon is already accurate — use it as-is without buffering or simplification
        ee = _get_ee()
        ee_geom = ee.Geometry.Polygon(coords)
        final_geom_dict = ee_geom.getInfo()
        area_km2 = round(ee_geom.area(maxError=1).getInfo() / 1e6, 4)
        centroid = ee_geom.centroid(maxError=1).getInfo()["coordinates"]
        bounds_coords = ee_geom.bounds(maxError=1).getInfo()["coordinates"][0]
    else:
        # --- Strategy 2: JRC ---
        source = "jrc"
        ee = _get_ee()
        buffered = _boundary_from_jrc(lat, lon, buffer_percent)
        final_geom_dict = buffered.getInfo()
        area_km2 = round(buffered.area(maxError=1).getInfo() / 1e6, 4)
        centroid = buffered.centroid(maxError=1).getInfo()["coordinates"]
        bounds_coords = buffered.bounds(maxError=1).getInfo()["coordinates"][0]

    min_lon_b = min(c[0] for c in bounds_coords)
    max_lon_b = max(c[0] for c in bounds_coords)
    min_lat_b = min(c[1] for c in bounds_coords)
    max_lat_b = max(c[1] for c in bounds_coords)

    return {
        "geojson": {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {
                        "area_km2": area_km2,
                        "source": source,
                        "name": water_name,
                    },
                    "geometry": final_geom_dict,
                }
            ],
        },
        "area_km2": area_km2,
        "centroid": [centroid[1], centroid[0]],
        "bbox": [min_lat_b, min_lon_b, max_lat_b, max_lon_b],
    }


def extract_terrain(geojson: dict, grid_size: int = 64) -> dict:
    """
    Extract DEM elevation grid and satellite bathymetry for a lake.
    Uses Copernicus GLO-30 DEM + Stumpf log-linear bathymetry from Sentinel-2.
    """
    ee = _get_ee()

    min_lat, min_lon, max_lat, max_lon = _geojson_bbox(geojson)

    water_geometry = _geojson_to_ee_geometry(geojson, ee)

    # Buffer the actual lake boundary by 20% of its diagonal — pads uniformly
    # around the real shape, not a square bbox expansion.
    # diagonal in metres ≈ sqrt((lat_span * 110540)² + (lon_span * 111320)²)
    import math as _math
    lat_span_m = (max_lat - min_lat) * 110540
    lon_span_m = (max_lon - min_lon) * 111320
    diagonal_m = _math.sqrt(lat_span_m ** 2 + lon_span_m ** 2)
    buffer_m   = diagonal_m * 0.20

    buffered_geometry = water_geometry.buffer(buffer_m, maxError=10)
    bbox = buffered_geometry.bounds(maxError=10)

    # --- DEM: Copernicus GLO-30 ---
    dem = ee.ImageCollection("COPERNICUS/DEM/GLO30").select("DEM").mosaic().clip(bbox)

    # --- Sentinel-2 for bathymetry and NDWI ---
    end_dt = datetime.utcnow()
    start_dt = end_dt - timedelta(days=90)
    s2_col = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(water_geometry)
        .filterDate(start_dt.strftime("%Y-%m-%d"), end_dt.strftime("%Y-%m-%d"))
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 30))
        .sort("CLOUDY_PIXEL_PERCENTAGE")
    )
    if s2_col.size().getInfo() == 0:
        s2_col = (
            ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
            .filterBounds(water_geometry)
            .filterDate(start_dt.strftime("%Y-%m-%d"), end_dt.strftime("%Y-%m-%d"))
            .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 70))
            .sort("CLOUDY_PIXEL_PERCENTAGE")
        )

    has_s2 = s2_col.size().getInfo() > 0

    # Build coordinate grids over the padded bbox
    # Use same buffer_m expressed in degrees to match buffered_geometry
    lat_pad = buffer_m / 110540.0
    lon_pad = buffer_m / (111320.0 * _math.cos(_math.radians((min_lat + max_lat) / 2)))
    padded_min_lat = min_lat - lat_pad
    padded_max_lat = max_lat + lat_pad
    padded_min_lon = min_lon - lon_pad
    padded_max_lon = max_lon + lon_pad
    x_coords = [padded_min_lon + (padded_max_lon - padded_min_lon) * i / (grid_size - 1) for i in range(grid_size)]
    y_coords = [padded_min_lat + (padded_max_lat - padded_min_lat) * i / (grid_size - 1) for i in range(grid_size)]

    # Scale for DEM sampling (aim for ~30m resolution)
    lat_span_m = (padded_max_lat - padded_min_lat) * 110540
    lon_span_m = (padded_max_lon - padded_min_lon) * 111320 * math.cos(math.radians((padded_min_lat + padded_max_lat) / 2))
    scale = max(30, int(max(lat_span_m, lon_span_m) / grid_size))

    # Sample DEM on grid
    dem_stats = dem.reduceRegion(
        reducer=ee.Reducer.mean(),
        geometry=bbox,
        scale=scale,
        maxPixels=1e9,
        bestEffort=True,
    ).getInfo()
    dem_mean = dem_stats.get("DEM") or 0.0

    # For a proper grid, use sampleRectangle or manual grid sampling
    # Build a list of ee.Geometry.Point for each grid cell and sample
    # For efficiency, sample the entire bbox and interpolate

    # Build grid as sample points
    all_points = []
    for row in range(grid_size):
        for col in range(grid_size):
            all_points.append(ee.Feature(
                ee.Geometry.Point([x_coords[col], y_coords[row]]),
                {"row": row, "col": col}
            ))
    fc_grid = ee.FeatureCollection(all_points)

    # Sample DEM at each grid point
    dem_sampled = dem.sampleRegions(
        collection=fc_grid,
        scale=scale,
        geometries=False,
        tileScale=4,
    )
    dem_info = dem_sampled.getInfo()
    dem_lookup = {}
    for feat in dem_info.get("features", []):
        props = feat["properties"]
        r, c = int(props.get("row", 0)), int(props.get("col", 0))
        dem_lookup[(r, c)] = props.get("DEM", dem_mean)

    raw_grid = np.array([
        [float(dem_lookup.get((row, col), dem_mean) or dem_mean) for col in range(grid_size)]
        for row in range(grid_size)
    ], dtype=np.float32)

    # Clip outliers: clamp to [p2, p98] before smoothing to kill building/tree spikes
    p2, p98 = float(np.percentile(raw_grid, 2)), float(np.percentile(raw_grid, 98))
    raw_grid = np.clip(raw_grid, p2, p98)

    # Gaussian smooth to further reduce remaining DSM noise
    from scipy.ndimage import gaussian_filter
    smoothed = gaussian_filter(raw_grid, sigma=2.0)

    elevation_grid = [[round(float(smoothed[row, col]), 2) for col in range(grid_size)] for row in range(grid_size)]

    # --- Water surface elevation: median DEM at water pixels ---
    if has_s2:
        s2_image = s2_col.first()
        ndwi = s2_image.normalizedDifference(["B3", "B8"]).rename("NDWI")
        water_mask = ndwi.gt(0.05)
        dem_water = dem.updateMask(water_mask)
        water_elev_stats = dem_water.reduceRegion(
            reducer=ee.Reducer.median(),
            geometry=water_geometry,
            scale=30,
            maxPixels=1e9,
            bestEffort=True,
        ).getInfo()
        water_surface_elevation = water_elev_stats.get("DEM") or dem_mean
    else:
        water_surface_elevation = dem_mean

    # --- Phase 1: GLOBathy depth raster (preferred over Stumpf) ---
    # GLOBathy is a pre-computed global lake bathymetry dataset at 30m resolution.
    # It gives actual depth (m) at each pixel inside the lake boundary,
    # derived from HydroLAKES morphometry — far more reliable than optical SDB.
    globathy_grid = None
    bathymetry_grid = None
    max_depth_m = 0.0
    mean_depth_m = 0.0
    volume_estimate_mcm = 0.0
    hypsometric_curve = None
    bathymetry_source = "none"

    try:
        globathy = ee.Image("projects/sat-io/open-datasets/GLOBathy/GLOBathy_bathymetry")
        # Sample GLOBathy at the same grid points used for DEM
        globathy_sampled = globathy.sampleRegions(
            collection=fc_grid,
            scale=30,
            geometries=False,
            tileScale=4,
        )
        globathy_info = globathy_sampled.getInfo()
        globathy_lookup = {}
        for feat in globathy_info.get("features", []):
            props = feat["properties"]
            r, c = int(props.get("row", 0)), int(props.get("col", 0))
            # GLOBathy band name is 'b1'
            val = props.get("b1") or props.get("GLOBathy_bathymetry")
            if val is not None:
                globathy_lookup[(r, c)] = float(val)

        globathy_grid = []
        globathy_depth_vals = []
        for row in range(grid_size):
            row_data = []
            for col in range(grid_size):
                val = globathy_lookup.get((row, col))
                if val is not None and val > 0:
                    row_data.append(round(val, 2))
                    globathy_depth_vals.append(val)
                else:
                    row_data.append(None)
            globathy_grid.append(row_data)

        if globathy_depth_vals:
            max_depth_m = round(max(globathy_depth_vals), 2)
            mean_depth_m = round(sum(globathy_depth_vals) / len(globathy_depth_vals), 2)
            bathymetry_source = "globathy"
            # Use GLOBathy grid as primary bathymetry_grid (backwards compat)
            bathymetry_grid = globathy_grid
            # Build hypsometric curve from GLOBathy depths
            hypsometric_curve = _build_hypsometric_curve(
                globathy_grid, x_coords, y_coords, float(water_surface_elevation)
            )
            # Full-capacity volume = last point on the curve
            if hypsometric_curve:
                volume_estimate_mcm = hypsometric_curve[-1]["volume_mcm"]
    except Exception as exc:
        # GLOBathy not available — fall through to Stumpf
        globathy_grid = None
        globathy_depth_vals = []
        hypsometric_curve = None
        bathymetry_source = "none"

    # --- Phase 1 fallback: Stumpf log-linear optical bathymetry ---
    # Used only when GLOBathy has no data for this lake (rare for Indian lakes).
    if not globathy_depth_vals and has_s2:
        s2_image = s2_col.first()
        b2 = s2_image.select("B2").toFloat()
        b3 = s2_image.select("B3").toFloat()

        depth_index = s2_image.expression(
            "log(1000 * B2) / log(1000 * B3)",
            {"B2": b2, "B3": b3}
        ).rename("depth_index")

        m1, m0 = 10.0, 8.0
        depth_relative = depth_index.multiply(m1).subtract(m0).rename("depth_m")

        ndwi_img = s2_image.normalizedDifference(["B3", "B8"]).rename("NDWI")
        water_mask = ndwi_img.gt(0.05)
        depth_water = depth_relative.updateMask(water_mask).clamp(0, 5)

        bathy_sampled = depth_water.sampleRegions(
            collection=fc_grid, scale=scale, geometries=False, tileScale=4,
        )
        bathy_info = bathy_sampled.getInfo()
        bathy_lookup = {}
        for feat in bathy_info.get("features", []):
            props = feat["properties"]
            r, c = int(props.get("row", 0)), int(props.get("col", 0))
            bathy_lookup[(r, c)] = props.get("depth_m")

        bathymetry_grid = []
        depth_vals = []
        for row in range(grid_size):
            row_data = []
            for col in range(grid_size):
                val = bathy_lookup.get((row, col))
                if val is not None and val > 0:
                    row_data.append(round(float(val), 2))
                    depth_vals.append(float(val))
                else:
                    row_data.append(None)
            bathymetry_grid.append(row_data)

        if depth_vals:
            max_depth_m = round(max(depth_vals), 2)
            mean_depth_m = round(sum(depth_vals) / len(depth_vals), 2)
            bathymetry_source = "stumpf"
            volume_estimate_mcm = _terrain_volume_mcm(
                elevation_grid, x_coords, y_coords, geojson, water_fraction=1.0
            )

    all_elevs = [v for row in elevation_grid for v in row if v is not None]
    elevation_min = round(min(all_elevs), 2) if all_elevs else 0.0
    elevation_max = round(max(all_elevs), 2) if all_elevs else 0.0

    # --- Satellite texture: composite ESRI World Imagery XYZ tiles into a single PNG ---
    satellite_texture_url = None
    try:
        import requests as _req
        import base64 as _b64
        from io import BytesIO
        from PIL import Image as _PILImage

        # Choose zoom level so tiles cover the padded bbox at reasonable detail
        def _deg2tile(lat_deg, lon_deg, zoom):
            import math as _m
            lat_r = _m.radians(lat_deg)
            n = 2 ** zoom
            x = int((lon_deg + 180.0) / 360.0 * n)
            y = int((1.0 - _m.asinh(_m.tan(lat_r)) / _m.pi) / 2.0 * n)
            return x, y

        def _tile2deg(x, y, zoom):
            import math as _m
            n = 2 ** zoom
            lon = x / n * 360.0 - 180.0
            lat = _m.degrees(_m.atan(_m.sinh(_m.pi * (1 - 2 * y / n))))
            return lat, lon

        # Pick zoom so we cover the bbox with ~4-8 tiles on each axis
        span_lat = padded_max_lat - padded_min_lat
        for zoom in range(18, 10, -1):
            x0, y0 = _deg2tile(padded_max_lat, padded_min_lon, zoom)  # top-left
            x1, y1 = _deg2tile(padded_min_lat, padded_max_lon, zoom)  # bottom-right
            nx = x1 - x0 + 1
            ny = y1 - y0 + 1
            if nx <= 8 and ny <= 8:
                break

        tile_size = 256
        canvas_w = nx * tile_size
        canvas_h = ny * tile_size
        canvas = _PILImage.new("RGB", (canvas_w, canvas_h))

        headers = {"User-Agent": "Mozilla/5.0 (compatible; terrain-service/1.0)"}
        for ty in range(y0, y1 + 1):
            for tx in range(x0, x1 + 1):
                url = f"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{zoom}/{ty}/{tx}"
                r = _req.get(url, timeout=10, headers=headers)
                if r.status_code == 200 and "image" in r.headers.get("content-type", ""):
                    tile_img = _PILImage.open(BytesIO(r.content)).convert("RGB")
                    px = (tx - x0) * tile_size
                    py = (ty - y0) * tile_size
                    canvas.paste(tile_img, (px, py))

        # Crop canvas to exactly the padded bbox extent
        # Tile grid covers: top-left corner of tile(x0,y0) to bottom-right of tile(x1,y1)
        lat_tl, lon_tl = _tile2deg(x0,   y0,   zoom)  # top-left of grid
        lat_br, lon_br = _tile2deg(x1+1, y1+1, zoom)  # bottom-right of grid
        total_lon = lon_br - lon_tl
        total_lat = lat_tl - lat_br  # positive (top > bottom)

        crop_l = int((padded_min_lon - lon_tl) / total_lon * canvas_w)
        crop_r = int((padded_max_lon - lon_tl) / total_lon * canvas_w)
        crop_t = int((lat_tl - padded_max_lat) / total_lat * canvas_h)
        crop_b = int((lat_tl - padded_min_lat) / total_lat * canvas_h)
        crop_l = max(0, crop_l); crop_r = min(canvas_w, crop_r)
        crop_t = max(0, crop_t); crop_b = min(canvas_h, crop_b)

        if crop_r > crop_l and crop_b > crop_t:
            cropped = canvas.crop((crop_l, crop_t, crop_r, crop_b))
            # Resize to 512×512 for consistent texture size
            cropped = cropped.resize((512, 512), _PILImage.LANCZOS)
            buf = BytesIO()
            cropped.save(buf, format="PNG")
            satellite_texture_url = "data:image/png;base64," + _b64.b64encode(buf.getvalue()).decode()
    except Exception as _tex_exc:
        import traceback as _tb
        print(f"[terrain] satellite texture failed: {_tex_exc}\n{_tb.format_exc()}")
        satellite_texture_url = None

    return {
        "elevation_grid": elevation_grid,
        "bathymetry_grid": bathymetry_grid,
        "globathy_grid": globathy_grid,
        "x_coords": [round(v, 6) for v in x_coords],
        "y_coords": [round(v, 6) for v in y_coords],
        "elevation_min": elevation_min,
        "elevation_max": elevation_max,
        "water_surface_elevation": round(float(water_surface_elevation), 2),
        "max_depth_m": max_depth_m,
        "mean_depth_m": mean_depth_m,
        "volume_estimate_mcm": volume_estimate_mcm,
        "hypsometric_curve": hypsometric_curve,
        "bathymetry_source": bathymetry_source,
        "satellite_texture_url": satellite_texture_url,
    }


def get_water_history(
    geojson: dict,
    years: int = 5,
    base_volume_mcm: float | None = None,
    elevation_grid: list[list[float]] | None = None,
    x_coords: list[float] | None = None,
    y_coords: list[float] | None = None,
    hypsometric_curve: list[dict] | None = None,
) -> dict:
    """
    Compute monthly water history using a single batch GEE call.

    Volume pipeline (priority order):
      1. ICESat-2 ATL13 measured elevation → hypsometric curve lookup  (best)
      2. NDWI area → hypsometric curve lookup                          (good)
      3. NDWI area → DEM-based terrain integration                     (fallback)
      4. Linear scaling of base_volume_mcm                             (last resort)
    """
    ee = _get_ee()
    geometry = _geojson_to_ee_geometry(geojson, ee)
    min_lat, min_lon, max_lat, max_lon = _geojson_bbox(geojson)

    end_dt = datetime.utcnow()
    start_dt = end_dt - timedelta(days=years * 365)
    start_str = start_dt.strftime("%Y-%m-%d")
    end_str = end_dt.strftime("%Y-%m-%d")

    area_m2 = geometry.area(maxError=10).getInfo()
    area_km2 = area_m2 / 1e6

    # --- Step 1: batch monthly metrics via single getInfo() ---
    s2_col = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(geometry)
        .filterDate(start_str, end_str)
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 70))
        .map(lambda img: _add_indices(img, ee))
    )

    n_months = (end_dt.year - start_dt.year) * 12 + end_dt.month - start_dt.month + 1
    month_list = ee.List.sequence(0, n_months - 1)

    def reduce_month(n):
        t0 = ee.Date(start_str).advance(n, "month")
        t1 = t0.advance(1, "month")
        month_col = s2_col.filterDate(t0, t1)
        size = month_col.size()

        def compute(_):
            best = ee.Image(month_col.sort("CLOUDY_PIXEL_PERCENTAGE").first())
            cloud_pct = best.get("CLOUDY_PIXEL_PERCENTAGE")
            stats = best.select(["NDWI", "BGA", "Chl", "Turbidity", "TSS", "NDVI", "Clarity"]).reduceRegion(
                reducer=ee.Reducer.mean(),
                geometry=geometry,
                scale=30,
                maxPixels=1e8,
                bestEffort=True,
            )
            # Use -0.3 threshold to capture turbid/degraded water bodies
            # (clean water: NDWI > 0.2, turbid: -0.1 to -0.3, bare soil: < -0.3)
            water_frac = best.select("NDWI").gt(-0.3).reduceRegion(
                reducer=ee.Reducer.mean(),
                geometry=geometry,
                scale=30,
                maxPixels=1e8,
                bestEffort=True,
            ).get("NDWI")
            return ee.Feature(None, {
                "date": t0.format("YYYY-MM"),
                "size": size,
                "NDWI": stats.get("NDWI"),
                "BGA": stats.get("BGA"),
                "Chl": stats.get("Chl"),
                "Turbidity": stats.get("Turbidity"),
                "TSS": stats.get("TSS"),
                "NDVI": stats.get("NDVI"),
                "Clarity": stats.get("Clarity"),
                "water_fraction": water_frac,
                "cloud_cover_pct": cloud_pct,
            })

        empty = ee.Feature(None, {"date": t0.format("YYYY-MM"), "size": 0})
        return ee.Algorithms.If(size.gt(0), compute(None), empty)

    fc = ee.FeatureCollection(month_list.map(reduce_month))
    features = fc.getInfo().get("features", [])

    monthly_data = []
    ndwi_by_month: dict[str, float] = {}

    # --- Phase 2: Pre-fetch ICESat-2 ATL13 water levels for all months ---
    # We query one month at a time. ICESat-2 has a ~91-day exact repeat but
    # sub-cycles give partial coverage monthly. Where available this is the
    # most accurate water surface elevation measurement available from space.
    icesat2_levels: dict[str, float] = {}  # "YYYY-MM" → elevation (m ASL)
    for feat in features:
        p = feat.get("properties", {})
        if not p.get("size") or p["size"] == 0:
            continue
        date_str = p.get("date", "")
        if not date_str:
            continue
        try:
            yr, mo = int(date_str[:4]), int(date_str[5:7])
            level = _icesat2_water_level(geometry, ee, yr, mo)
            if level is not None:
                icesat2_levels[date_str] = level
        except Exception:
            pass

    for feat in features:
        p = feat.get("properties", {})
        if not p.get("size") or p["size"] == 0:
            continue
        date = p.get("date", "")
        ndwi = round(float(p.get("NDWI") or 0.0), 4)
        water_frac = round(float(p.get("water_fraction") or 0.0), 4)
        water_area = round(water_frac * area_km2, 4)
        cloud_cover_pct = round(float(p.get("cloud_cover_pct") or 0.0), 1)
        low_confidence = cloud_cover_pct > 40.0
        ndwi_by_month[date] = ndwi

        # --- Phase 3: Volume pipeline (priority order) ---
        water_surface_elev_m: float | None = None
        elev_source: str = "ndwi_derived"
        volume_mcm: float | None = None

        if date in icesat2_levels:
            # Priority 1: ICESat-2 measured elevation → hypsometric lookup
            water_surface_elev_m = icesat2_levels[date]
            elev_source = "icesat2"
            if hypsometric_curve:
                # Find the area at this elevation from the curve, then look up volume
                # by interpolating on elevation directly
                for i in range(1, len(hypsometric_curve)):
                    lo, hi = hypsometric_curve[i - 1], hypsometric_curve[i]
                    if lo["elevation_m"] <= water_surface_elev_m <= hi["elevation_m"]:
                        if hi["elevation_m"] == lo["elevation_m"]:
                            volume_mcm = round(hi["volume_mcm"], 4)
                        else:
                            t = (water_surface_elev_m - lo["elevation_m"]) / (hi["elevation_m"] - lo["elevation_m"])
                            volume_mcm = round(lo["volume_mcm"] + t * (hi["volume_mcm"] - lo["volume_mcm"]), 4)
                        break
                if volume_mcm is None and hypsometric_curve:
                    volume_mcm = round(hypsometric_curve[-1]["volume_mcm"], 4)

        if volume_mcm is None and hypsometric_curve:
            # Priority 2: NDWI area → hypsometric curve lookup
            water_surface_elev_m = _hypsometric_elevation(hypsometric_curve, water_area)
            volume_mcm = _hypsometric_volume(hypsometric_curve, water_area)
            elev_source = "ndwi_derived"

        if volume_mcm is None and elevation_grid and x_coords and y_coords:
            # Priority 3: DEM terrain integration (fallback)
            volume_mcm = _terrain_volume_mcm(elevation_grid, x_coords, y_coords, geojson, water_frac)
            elev_source = "ndwi_derived"

        if volume_mcm is None and base_volume_mcm:
            # Priority 4: linear scaling (last resort)
            volume_mcm = round(water_frac * base_volume_mcm, 4)
            elev_source = "ndwi_derived"

        monthly_data.append({
            "date": date,
            "water_area_km2": water_area,
            "water_fraction": water_frac,
            "ndwi_mean": ndwi,
            "ndvi_mean": round(float(p.get("NDVI") or 0.0), 4),
            "turbidity_mean": round(float(p.get("Turbidity") or 0.0), 4),
            "clarity_index": round(float(p.get("Clarity") or 0.0), 4),
            "silt_index": round(float(p.get("TSS") or 0.0), 4),
            "volume_mcm": volume_mcm,
            "cloud_cover_pct": cloud_cover_pct,
            "low_confidence": low_confidence,
            "water_surface_elev_m": water_surface_elev_m,
            "elev_source": elev_source,
        })

    # --- Step 2: water masks from JRC occurrence — single getInfo() ---
    # JRC occurrence = % of time a pixel was water (0-100).
    # We threshold it per month using the month's NDWI to expand/contract
    # the water extent naturally: high NDWI month → lower threshold (more water)
    jrc_occurrence = ee.Image("JRC/GSW1_4/GlobalSurfaceWater").select("occurrence")

    mask_grid_size = 32
    x_step = (max_lon - min_lon) / mask_grid_size
    y_step = (max_lat - min_lat) / mask_grid_size

    grid_points = []
    for row in range(mask_grid_size):
        for col in range(mask_grid_size):
            clat = min_lat + (row + 0.5) * y_step
            clon = min_lon + (col + 0.5) * x_step
            grid_points.append(ee.Feature(
                ee.Geometry.Point([clon, clat]),
                {"row": row, "col": col}
            ))

    fc_grid = ee.FeatureCollection(grid_points)
    occ_sampled = jrc_occurrence.sampleRegions(
        collection=fc_grid,
        scale=30,
        geometries=False,
        tileScale=4,
    )
    occ_info = occ_sampled.getInfo()

    # Build occurrence grid (0-100)
    occ_grid = [[0.0] * mask_grid_size for _ in range(mask_grid_size)]
    for feat in occ_info.get("features", []):
        p = feat["properties"]
        r, c = int(p.get("row", 0)), int(p.get("col", 0))
        occ_grid[r][c] = float(p.get("occurrence") or 0.0)

    # For each month, threshold occurrence by NDWI-derived level.
    # Extended range to [-0.4 → 0.5] to handle turbid/degraded lakes
    # ndwi=0.4 (healthy) → threshold=20 (show all water)
    # ndwi=0.0 (turbid)  → threshold=50
    # ndwi=-0.4 (severe) → threshold=80 (only highly persistent pixels)
    water_masks = []
    for entry in monthly_data:
        ndwi = entry["ndwi_mean"]
        # Map ndwi [-0.4 → 0.5] to threshold [80 → 20]
        t = 80.0 - ((ndwi + 0.4) / 0.9) * 60.0
        threshold = max(20.0, min(80.0, t))
        grid = [
            [1.0 if occ_grid[row][col] >= threshold else 0.0 for col in range(mask_grid_size)]
            for row in range(mask_grid_size)
        ]
        water_masks.append({
            "date": entry["date"],
            "water_fraction_grid": grid,
        })

    # --- Summary ---
    areas = [m["water_area_km2"] for m in monthly_data if m["water_area_km2"] > 0]
    ndvi_vals = [m["ndvi_mean"] for m in monthly_data if m["ndvi_mean"] > 0]
    max_area = max(areas) if areas else 0.0
    min_area = min(areas) if areas else 0.0
    area_change_pct = round(((areas[-1] - areas[0]) / areas[0]) * 100, 2) if len(areas) >= 2 and areas[0] > 0 else 0.0
    avg_weed = round(float(sum(v for v in ndvi_vals if v > 0.2) / max(len(ndvi_vals), 1)) * 100, 2)

    n = len(areas)
    split = max(1, n // 5)
    first_avg = sum(areas[:split]) / split if areas else 0
    last_avg = sum(areas[-split:]) / split if areas else 0
    trend = "improving" if last_avg > first_avg * 1.05 else "degrading" if last_avg < first_avg * 0.95 else "stable"

    volumes = [m["volume_mcm"] for m in monthly_data if m.get("volume_mcm") is not None]
    max_volume_mcm = round(max(volumes), 4) if volumes else None
    min_volume_mcm = round(min(volumes), 4) if volumes else None

    return {
        "monthly_data": monthly_data,
        "water_masks": water_masks,
        "summary": {
            "max_area_km2": round(max_area, 4),
            "min_area_km2": round(min_area, 4),
            "area_change_pct": area_change_pct,
            "avg_weed_coverage_pct": avg_weed,
            "trend": trend,
            "max_volume_mcm": max_volume_mcm,
            "min_volume_mcm": min_volume_mcm,
        },
    }
