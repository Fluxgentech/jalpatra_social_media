"""Satellite time-series simulator. Deterministic per lake using a seed derived from lake name+coords.
Structured to be replaced with Sentinel Hub / Copernicus real data later without changing API shape."""

import hashlib
import math
import random
from datetime import datetime


def _seed(lake_name: str, lat: float, lng: float) -> int:
    key = f"{lake_name}|{lat:.4f}|{lng:.4f}"
    return int(hashlib.sha256(key.encode()).hexdigest()[:8], 16)


def generate_timeseries(lake_name: str, lat: float, lng: float, base_area_km2: float, years: int = 5):
    """Generate 5 years of quarterly satellite-derived metrics.
    Returns list of dicts sorted oldest→newest.
    Metrics: surface_area_km2, ndwi (water quality proxy), turbidity (0-100),
    weed_coverage_pct, chlorophyll_a (mg/m3).
    """
    rng = random.Random(_seed(lake_name, lat, lng))
    now = datetime.now()
    current_year = now.year
    start_year = current_year - years + 1

    # Baseline trends — some lakes degrade, some improve, decided by seed
    degradation_bias = rng.uniform(-0.35, 0.15)  # negative = degrading
    seasonality_amp = rng.uniform(0.05, 0.18)
    weed_growth_rate = rng.uniform(0.5, 3.5)  # % increase per year on average

    initial_ndwi = rng.uniform(0.15, 0.55)
    initial_weed = rng.uniform(3.0, 18.0)
    initial_turbidity = rng.uniform(15.0, 45.0)
    initial_chla = rng.uniform(4.0, 22.0)

    points = []
    for i in range(years * 4):  # quarterly
        year = start_year + i // 4
        quarter = i % 4 + 1
        month = quarter * 3 - 1  # Feb, May, Aug, Nov approx
        # progress fraction 0..1
        p = i / max(1, years * 4 - 1)
        # seasonal: monsoon high in Q3, dry in Q2
        seasonal = math.sin((quarter - 1) / 4.0 * 2 * math.pi + math.pi / 2) * seasonality_amp

        area = base_area_km2 * (1 + degradation_bias * p + seasonal + rng.uniform(-0.03, 0.03))
        area = max(base_area_km2 * 0.4, area)

        ndwi = initial_ndwi + degradation_bias * 0.4 * p + rng.uniform(-0.04, 0.04) + seasonal * 0.3
        ndwi = max(-0.2, min(0.9, ndwi))

        weed = initial_weed + weed_growth_rate * i / 4.0 - (degradation_bias * -1) * 8 * p + rng.uniform(-1.5, 1.5)
        weed = max(0.5, min(85.0, weed))

        turbidity = initial_turbidity + (-degradation_bias) * 30 * p + rng.uniform(-4, 4)
        turbidity = max(2.0, min(95.0, turbidity))

        chla = initial_chla + (-degradation_bias) * 12 * p + rng.uniform(-2, 2)
        chla = max(0.5, min(80.0, chla))

        points.append({
            "period": f"{year}-Q{quarter}",
            "year": year,
            "quarter": quarter,
            "date": f"{year}-{month:02d}-15",
            "surface_area_km2": round(area, 3),
            "ndwi": round(ndwi, 3),
            "turbidity_ntu": round(turbidity, 2),
            "weed_coverage_pct": round(weed, 2),
            "chlorophyll_a": round(chla, 2),
        })
    return points


def compute_summary(points):
    first = points[0]
    last = points[-1]
    area_change = last["surface_area_km2"] - first["surface_area_km2"]
    area_change_pct = (area_change / first["surface_area_km2"]) * 100 if first["surface_area_km2"] else 0
    ndwi_change = last["ndwi"] - first["ndwi"]
    weed_change = last["weed_coverage_pct"] - first["weed_coverage_pct"]
    turbidity_change = last["turbidity_ntu"] - first["turbidity_ntu"]

    # Health score 0-100 based on trends
    score = 70
    score += ndwi_change * 60
    score -= weed_change * 1.2
    score -= turbidity_change * 0.6
    score += area_change_pct * 0.6
    score = max(5, min(98, score))

    if score >= 75:
        status = "Healthy"
    elif score >= 55:
        status = "Moderate"
    elif score >= 35:
        status = "Degraded"
    else:
        status = "Critical"

    return {
        "start_period": first["period"],
        "end_period": last["period"],
        "surface_area_start_km2": first["surface_area_km2"],
        "surface_area_end_km2": last["surface_area_km2"],
        "surface_area_change_pct": round(area_change_pct, 2),
        "ndwi_start": first["ndwi"],
        "ndwi_end": last["ndwi"],
        "ndwi_change": round(ndwi_change, 3),
        "weed_coverage_start_pct": first["weed_coverage_pct"],
        "weed_coverage_end_pct": last["weed_coverage_pct"],
        "weed_coverage_change_pct": round(weed_change, 2),
        "turbidity_start_ntu": first["turbidity_ntu"],
        "turbidity_end_ntu": last["turbidity_ntu"],
        "turbidity_change_ntu": round(turbidity_change, 2),
        "chlorophyll_start": first["chlorophyll_a"],
        "chlorophyll_end": last["chlorophyll_a"],
        "health_score": round(score, 1),
        "health_status": status,
    }
