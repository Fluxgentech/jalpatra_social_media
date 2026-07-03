"""
Satellite processing service.
Ports logic from aquagenapi WaterQualitySatelliteProcessor — no Cosmos DB, no Azure, no lab calibration.
Takes GeoJSON polygon directly and returns raw satellite indices.
"""

import json
import os
import tempfile
from datetime import datetime, timedelta
from typing import Optional

import numpy as np
import pandas as pd

# Module-level cache so we only initialise GEE once per process
_ee_module = None


def initialize_earth_engine(service_account_json: dict) -> "ee":  # type: ignore[name-defined]
    """Initialise GEE with a service account dict. Returns the ee module."""
    import ee

    try:
        ee.Number(1).getInfo()
        return ee
    except Exception:
        pass

    if "client_email" not in service_account_json:
        raise RuntimeError("Invalid service account credentials: missing client_email field")

    with tempfile.NamedTemporaryFile(mode="w", suffix=".json", delete=False) as f:
        json.dump(service_account_json, f)
        key_file = f.name

    try:
        credentials = ee.ServiceAccountCredentials(service_account_json["client_email"], key_file)
        ee.Initialize(credentials)
    finally:
        if os.path.exists(key_file):
            os.remove(key_file)

    return ee


def _get_ee() -> "ee":  # type: ignore[name-defined]
    """Return an initialised ee module using service account from EARTH_ENGINE_SERVICE_ACCOUNT env var."""
    global _ee_module
    if _ee_module is not None:
        return _ee_module

    raw = os.getenv("EARTH_ENGINE_SERVICE_ACCOUNT", "")
    if not raw:
        raise RuntimeError("EARTH_ENGINE_SERVICE_ACCOUNT not set in .env")

    try:
        sa = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"EARTH_ENGINE_SERVICE_ACCOUNT is not valid JSON: {exc}") from exc

    _ee_module = initialize_earth_engine(sa)
    return _ee_module


def add_indices(img, ee):
    """Add NDWI, BGA, Chl, Turbidity, TSS, NDVI, Clarity bands to a Sentinel-2 image."""
    ndwi = img.normalizedDifference(["B3", "B8"]).rename("NDWI")
    bga = img.normalizedDifference(["B5", "B4"]).rename("BGA")
    chl = img.normalizedDifference(["B5", "B3"]).rename("Chl")
    turb = img.normalizedDifference(["B11", "B4"]).rename("Turbidity")
    tss = img.normalizedDifference(["B12", "B4"]).rename("TSS")
    ndvi = img.normalizedDifference(["B8", "B4"]).rename("NDVI")
    clarity = img.expression(
        "B2 / (B2 + B4)",
        {"B2": img.select("B2").toFloat(), "B4": img.select("B4").toFloat()}
    ).rename("Clarity")
    return img.addBands([ndwi, bga, chl, turb, tss, ndvi, clarity])


def _geojson_to_ee_geometry(boundary_geojson: dict, ee):
    """Convert a GeoJSON FeatureCollection to an EE Geometry using geemap (same as aquagenapi)."""
    import geemap
    fc = geemap.geojson_to_ee(boundary_geojson)
    return fc.geometry()


def get_available_dates(
    boundary_geojson: dict,
    start_date: str,
    end_date: str,
    cloud_threshold: float = 70,
) -> list[dict]:
    """
    Return list of {date, cloud_cover, image_count} dicts for dates that have
    Sentinel-2 imagery within the date range and below the cloud threshold.
    """
    ee = _get_ee()
    boundary = _geojson_to_ee_geometry(boundary_geojson, ee)

    s2_col = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(boundary)
        .filterDate(start_date, end_date)
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", cloud_threshold))
    )

    def _feat(image):
        return ee.Feature(
            None,
            {
                "date": ee.Date(image.get("system:time_start")).format("YYYY-MM-dd"),
                "cloud_cover": image.get("CLOUDY_PIXEL_PERCENTAGE"),
            },
        )

    dates_fc = s2_col.map(_feat)
    dates_list: list[str] = dates_fc.aggregate_array("date").getInfo()
    cloud_list: list[float] = dates_fc.aggregate_array("cloud_cover").getInfo()

    result: list[dict] = []
    unique_dates = sorted(set(dates_list))
    for d in unique_dates:
        indices = [i for i, x in enumerate(dates_list) if x == d]
        avg_cloud = sum(cloud_list[i] for i in indices) / len(indices)
        result.append({"date": d, "cloud_cover": round(avg_cloud, 2), "image_count": len(indices)})

    return result


def get_metrics_for_date(
    boundary_geojson: dict,
    date_str: str,
    cloud_threshold: float = 70,
    spacing: int = 30,
) -> Optional[dict]:
    """
    Sample the lake polygon on a 30-m grid for a single date.
    Returns mean indices across all water pixels (NDWI > 0.05), or None if no data.
    """
    ee = _get_ee()
    boundary = _geojson_to_ee_geometry(boundary_geojson, ee)

    start_dt = datetime.strptime(date_str, "%Y-%m-%d")
    end_str = (start_dt + timedelta(days=1)).strftime("%Y-%m-%d")

    s2_col = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(boundary)
        .filterDate(date_str, end_str)
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", cloud_threshold))
        .map(lambda img: add_indices(img, ee))
    )

    if s2_col.size().getInfo() == 0:
        return None

    # Best image (lowest cloud cover)
    image = s2_col.sort("CLOUDY_PIXEL_PERCENTAGE").first()
    cloud_cover = image.get("CLOUDY_PIXEL_PERCENTAGE").getInfo()

    composite = image.select(["NDWI", "BGA", "Chl", "Turbidity", "TSS", "NDVI", "Clarity"])

    # Grid-sample at 30 m spacing
    proj = ee.Projection("EPSG:4326").atScale(spacing)
    sampled = composite.sample(
        region=boundary,
        projection=proj,
        scale=spacing,
        geometries=False,
    )

    data = sampled.getInfo()
    features = data.get("features", [])
    if not features:
        return None

    rows = [f["properties"] for f in features]
    df = pd.DataFrame(rows)

    # Filter water pixels
    water_df = df[df.get("NDWI", pd.Series(dtype=float)) > 0.05] if "NDWI" in df.columns else df

    if water_df.empty:
        water_df = df  # fallback: use all sampled points

    def safe_mean(col: str) -> float:
        if col in water_df.columns:
            vals = pd.to_numeric(water_df[col], errors="coerce").dropna()
            return float(vals.mean()) if len(vals) > 0 else 0.0
        return 0.0

    # Weed coverage: fraction of water pixels with NDVI > 0.4
    ndvi_vals = pd.to_numeric(water_df.get("NDVI", pd.Series(dtype=float)), errors="coerce").dropna()
    weed_coverage_pct = round(float((ndvi_vals > 0.4).sum() / max(len(ndvi_vals), 1)) * 100, 2) if len(ndvi_vals) > 0 else 0.0

    return {
        "date": date_str,
        "ndwi_mean": round(safe_mean("NDWI"), 4),
        "bga_mean": round(safe_mean("BGA"), 4),
        "chl_mean": round(safe_mean("Chl"), 4),
        "turbidity_mean": round(safe_mean("Turbidity"), 4),
        "tss_mean": round(safe_mean("TSS"), 4),
        "ndvi_mean": round(safe_mean("NDVI"), 4),
        "clarity_index": round(safe_mean("Clarity"), 4),
        "weed_coverage_pct": weed_coverage_pct,
        "cloud_cover": round(cloud_cover, 2),
        "sample_count": len(water_df),
    }


def get_sampled_points(
    boundary_geojson: dict,
    spacing_m: int = 10,
) -> list[dict]:
    """
    Sample water indices at individual pixel locations (~150m grid) across the lake.
    Returns list of {latitude, longitude, ndwi_mean, turbidity_mean, bga_mean, chl_mean, tss_mean}.
    Only water pixels (NDWI > 0.05) are included.
    """
    ee = _get_ee()
    boundary = _geojson_to_ee_geometry(boundary_geojson, ee)

    end_dt = datetime.utcnow()
    start_dt = end_dt - timedelta(days=60)

    s2_col = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(boundary)
        .filterDate(start_dt.strftime("%Y-%m-%d"), end_dt.strftime("%Y-%m-%d"))
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 30))
        .map(lambda img: add_indices(img, ee))
        .sort("CLOUDY_PIXEL_PERCENTAGE")
    )

    if s2_col.size().getInfo() == 0:
        # Relax cloud threshold
        s2_col = (
            ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
            .filterBounds(boundary)
            .filterDate(start_dt.strftime("%Y-%m-%d"), end_dt.strftime("%Y-%m-%d"))
            .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 70))
            .map(lambda img: add_indices(img, ee))
            .sort("CLOUDY_PIXEL_PERCENTAGE")
        )

    if s2_col.size().getInfo() == 0:
        return []

    # Use a median composite over all available images instead of just the
    # least-cloudy single image. This fills cloud gaps and gives a stable
    # multi-temporal average for each pixel, which produces a much denser
    # and more representative point grid.
    composite = s2_col.median().select(["NDWI", "BGA", "Chl", "Turbidity", "TSS"])

    # Auto-scale spacing so we stay under GEE's 5000-feature getInfo() limit.
    area_m2 = boundary.area(maxError=1).getInfo()
    min_spacing = max(spacing_m, int((area_m2 / 4000) ** 0.5))

    # Use a lenient water mask (NDWI > -0.1) to include turbid/silty water
    # that scores lower than clear water. Strict 0.05 threshold was cutting out
    # most pixels of seasonal/turbid lakes.
    water_mask = composite.select("NDWI").gt(-0.1)
    masked = composite.updateMask(water_mask)

    sampled = masked.sample(
        region=boundary,
        scale=min_spacing,
        geometries=True,
        dropNulls=True,
    ).limit(5000)

    info = sampled.getInfo()

    points = []
    for feat in info.get("features", []):
        coords = feat.get("geometry", {}).get("coordinates", [])
        props = feat.get("properties", {})
        if not coords or len(coords) < 2:
            continue
        points.append({
            "latitude": round(coords[1], 6),
            "longitude": round(coords[0], 6),
            "ndwi_mean": round(float(props.get("NDWI") or 0.0), 4),
            "turbidity_mean": round(float(props.get("Turbidity") or 0.0), 4),
            "bga_mean": round(float(props.get("BGA") or 0.0), 4),
            "chl_mean": round(float(props.get("Chl") or 0.0), 4),
            "tss_mean": round(float(props.get("TSS") or 0.0), 4),
        })

    return points


def get_monthly_time_series(boundary_geojson: dict, months: int = 24) -> list[dict]:
    """
    Build monthly time series using a single server-side GEE map() + one getInfo() call.
    Picks the least-cloudy image per month, reduces all bands at once — no Python loop.
    """
    ee = _get_ee()
    boundary = _geojson_to_ee_geometry(boundary_geojson, ee)

    end_dt = datetime.utcnow()
    start_dt = end_dt - timedelta(days=months * 31)
    start_str = start_dt.strftime("%Y-%m-%d")
    end_str = end_dt.strftime("%Y-%m-%d")

    s2_col = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(boundary)
        .filterDate(start_str, end_str)
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 70))
        .map(lambda img: add_indices(img, ee))
    )

    # Build list of monthly start timestamps (server-side via ee.List)
    def month_start_millis(n):
        return ee.Date(start_str).advance(n, "month").millis()

    n_months = (
        (end_dt.year - start_dt.year) * 12 + end_dt.month - start_dt.month + 1
    )
    month_list = ee.List.sequence(0, n_months - 1)

    def reduce_month(n):
        t0 = ee.Date(start_str).advance(n, "month")
        t1 = t0.advance(1, "month")
        month_col = s2_col.filterDate(t0, t1)
        size = month_col.size()

        # Use ee.Algorithms.If to avoid evaluating image ops on empty collections
        def compute(_):
            best = ee.Image(month_col.sort("CLOUDY_PIXEL_PERCENTAGE").first())
            stats = best.select(["NDWI", "BGA", "Chl", "Turbidity", "TSS", "NDVI", "Clarity"]).reduceRegion(
                reducer=ee.Reducer.mean(),
                geometry=boundary,
                scale=30,
                maxPixels=1e8,
                bestEffort=True,
            )
            water_fraction = best.select("NDWI").gt(0.05).reduceRegion(
                reducer=ee.Reducer.mean(),
                geometry=boundary,
                scale=30,
                maxPixels=1e8,
                bestEffort=True,
            ).get("NDWI")
            return ee.Feature(None, {
                "date": t0.format("YYYY-MM-dd"),
                "size": size,
                "cloud_cover": best.get("CLOUDY_PIXEL_PERCENTAGE"),
                "NDWI": stats.get("NDWI"),
                "BGA": stats.get("BGA"),
                "Chl": stats.get("Chl"),
                "Turbidity": stats.get("Turbidity"),
                "TSS": stats.get("TSS"),
                "NDVI": stats.get("NDVI"),
                "Clarity": stats.get("Clarity"),
                "water_fraction": water_fraction,
            })

        empty = ee.Feature(None, {"date": t0.format("YYYY-MM-dd"), "size": 0})
        return ee.Algorithms.If(size.gt(0), compute(None), empty)

    fc = ee.FeatureCollection(month_list.map(reduce_month))
    # Single round-trip to GEE
    features = fc.getInfo().get("features", [])

    results: list[dict] = []
    for feat in features:
        p = feat.get("properties", {})
        if not p.get("size") or p["size"] == 0:
            continue
        results.append({
            "date": p.get("date", ""),
            "ndwi_mean": round(float(p.get("NDWI") or 0.0), 4),
            "bga_mean": round(float(p.get("BGA") or 0.0), 4),
            "chl_mean": round(float(p.get("Chl") or 0.0), 4),
            "turbidity_mean": round(float(p.get("Turbidity") or 0.0), 4),
            "tss_mean": round(float(p.get("TSS") or 0.0), 4),
            "ndvi_mean": round(float(p.get("NDVI") or 0.0), 4),
            "clarity_index": round(float(p.get("Clarity") or 0.0), 4),
            "cloud_cover": round(float(p.get("cloud_cover") or 0.0), 2),
            "water_fraction": round(float(p.get("water_fraction") or 0.0), 4),
        })

    return results


def get_tile_url(boundary_geojson: dict, viz: str = "truecolor") -> Optional[dict]:
    """
    Generate a GEE map tile URL for the most recent Sentinel-2 image over the lake.
    Sentinel-2 revisit is ~5 days; we prefer the newest image within 30 days,
    falling back to 90 days then 180 days if the area has been cloudy.
    viz options: "truecolor", "ndwi", "turbidity", "ndvi", "weed"
    Returns { tile_url, date } or None on failure.
    """
    ee = _get_ee()
    boundary = _geojson_to_ee_geometry(boundary_geojson, ee)

    end_dt = datetime.utcnow()

    def _query(days_back: int, max_cloud: int):
        start_dt = end_dt - timedelta(days=days_back)
        return (
            ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
            .filterBounds(boundary)
            .filterDate(start_dt.strftime("%Y-%m-%d"), end_dt.strftime("%Y-%m-%d"))
            .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", max_cloud))
            .map(lambda img: add_indices(img, ee))
            .sort("system:time_start", False)  # newest first
        )

    # Try progressively wider windows, always picking the newest available image
    s2_col = _query(30, 20)
    if s2_col.size().getInfo() == 0:
        s2_col = _query(30, 60)
    if s2_col.size().getInfo() == 0:
        s2_col = _query(90, 30)
    if s2_col.size().getInfo() == 0:
        s2_col = _query(180, 60)
    if s2_col.size().getInfo() == 0:
        return None

    image = s2_col.first()  # newest image in the winning window
    date = ee.Date(image.get("system:time_start")).format("YYYY-MM-dd").getInfo()

    if viz == "ndwi":
        vis_image = image.select("NDWI")
        vis_params = {"min": -0.2, "max": 0.6, "palette": ["#8B4513", "#F4A460", "#90EE90", "#00CED1", "#0000CD"]}
    elif viz == "turbidity":
        vis_image = image.select("Turbidity")
        vis_params = {"min": -0.1, "max": 0.3, "palette": ["#000080", "#4169E1", "#87CEEB", "#FFD700", "#FF4500"]}
    elif viz == "ndvi":
        vis_image = image.select("NDVI")
        vis_params = {"min": -0.1, "max": 0.6, "palette": ["#8B4513", "#F4A460", "#FFFF00", "#32CD32", "#006400"]}
    elif viz == "weed":
        # NDVI over water pixels only — highlights aquatic vegetation
        water_mask = image.select("NDWI").gt(0.05)
        vis_image = image.select("NDVI").updateMask(water_mask)
        vis_params = {"min": 0.0, "max": 0.5, "palette": ["#ADD8E6", "#90EE90", "#228B22", "#006400"]}
    else:
        # True color: B4=Red, B3=Green, B2=Blue
        # min=200 removes atmospheric haze floor, max=2800 avoids blown highlights,
        # per-band gamma brightens mid-tones to match basemap-quality appearance.
        vis_image = image.select(["B4", "B3", "B2"])
        vis_params = {"min": 200, "max": 2800, "gamma": [1.6, 1.55, 1.5]}

    map_id = vis_image.getMapId(vis_params)
    tile_url = map_id["tile_fetcher"].url_format

    return {"tile_url": tile_url, "date": date, "viz": viz}


def process_lake(
    boundary_geojson: dict,
    start_date: str,
    end_date: str,
) -> dict:
    """
    1. Get available Sentinel-2 dates for the polygon.
    2. Build a 24-month monthly time series.
    3. Return time_series list + current_metrics (most recent month's data).
    """
    # Available dates — one per month (last clear pass of each month)
    available = get_available_dates(boundary_geojson, start_date, end_date)
    # Group by YYYY-MM and pick the last date in each month
    monthly_best: dict[str, str] = {}
    for d in available:
        ym = d["date"][:7]  # "YYYY-MM"
        monthly_best[ym] = d["date"]  # dates are sorted, last wins
    available_date_strs = sorted(monthly_best.values())

    # Monthly time series (last 5 years)
    time_series = get_monthly_time_series(boundary_geojson, months=60)

    # Current metrics = most recent month in time series, or fall back to most recent available date
    current_metrics: Optional[dict] = None
    if time_series:
        latest_ts = time_series[-1]
        current_metrics = {
            "ndwi_mean": latest_ts["ndwi_mean"],
            "turbidity_mean": latest_ts["turbidity_mean"],
            "bga_mean": latest_ts["bga_mean"],
            "chl_mean": latest_ts["chl_mean"],
            "tss_mean": latest_ts["tss_mean"],
            "sample_count": len(time_series),  # number of monthly composites in series
            "cloud_cover": latest_ts["cloud_cover"],
            "date": latest_ts["date"],
            "weed_coverage_pct": None,
            "clarity_index": round(float(latest_ts.get("clarity_index", 0.0)), 4),
            "silt_index": round(float(latest_ts.get("tss_mean", 0.0)), 4),
        }
    elif available_date_strs:
        # Fallback: process the most recent available date individually
        most_recent = available_date_strs[-1]
        metrics = get_metrics_for_date(boundary_geojson, most_recent)
        if metrics:
            current_metrics = {
                "ndwi_mean": metrics["ndwi_mean"],
                "turbidity_mean": metrics["turbidity_mean"],
                "bga_mean": metrics["bga_mean"],
                "chl_mean": metrics["chl_mean"],
                "tss_mean": metrics["tss_mean"],
                "sample_count": metrics["sample_count"],
                "cloud_cover": metrics["cloud_cover"],
                "date": metrics["date"],
            }

    if current_metrics is None:
        raise ValueError("No satellite data found for this lake and date range.")

    # Compute water_area_change: first 3 months avg NDWI vs last 3 months avg NDWI
    water_area_change = None
    if len(time_series) >= 6:
        first3 = np.mean([t["ndwi_mean"] for t in time_series[:3]])
        last3 = np.mean([t["ndwi_mean"] for t in time_series[-3:]])
        if first3 != 0:
            water_area_change = round(((last3 - first3) / abs(first3)) * 100, 2)

    current_metrics["water_area_change"] = water_area_change

    # Generate Sentinel-2 tile URLs for map overlay
    tile_layers = {}
    for viz in ["truecolor", "ndwi", "turbidity"]:
        try:
            result = get_tile_url(boundary_geojson, viz)
            if result:
                tile_layers[viz] = result
        except Exception:
            pass

    # Sample individual pixel points within the boundary
    sampled_points = []
    try:
        sampled_points = get_sampled_points(boundary_geojson, spacing_m=10)
    except Exception:
        pass

    return {
        "available_dates": available_date_strs,
        "time_series": time_series,
        "current_metrics": current_metrics,
        "tile_layers": tile_layers,
        "sampled_points": sampled_points,
    }
