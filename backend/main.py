"""
WRI Lake Intelligence — FastAPI backend.
Standalone: no aquagenapi, no login, no Cosmos DB, no Azure.
"""

import os
from datetime import datetime, timedelta

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from models import (  # noqa: E402
    AnalyzeRequest,
    AnalyzeResponse,
    ValidatePointRequest,
    ValidatePointResponse,
    ExtractBoundaryRequest,
    ExtractBoundaryResponse,
    TerrainRequest,
    TerrainResponse,
    WaterHistoryRequest,
    WaterHistoryResponse,
    TileUrlRequest,
)

app = FastAPI(title="WRI Lake Intelligence API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:4173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _require_gee():
    """Raise HTTP 503 if GEE credentials are not configured."""
    if not os.getenv("EARTH_ENGINE_SERVICE_ACCOUNT", "").strip():
        raise HTTPException(
            status_code=503,
            detail="GEE credentials not configured. Running in demo mode.",
        )


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    """
    Process a lake polygon with Google Earth Engine and return satellite metrics,
    time series, and AI-generated insights.

    If GEE credentials are not configured, returns HTTP 503 so the frontend
    can automatically fall back to demo mode.
    """
    _require_gee()

    # Default date range: last 24 months
    end_date = req.end_date or datetime.utcnow().strftime("%Y-%m-%d")
    start_date = req.start_date or (datetime.utcnow() - timedelta(days=730)).strftime("%Y-%m-%d")

    # --- Satellite processing ---
    from services.satellite import process_lake  # lazy import so GEE init is deferred

    try:
        result = process_lake(req.geojson, start_date, end_date)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Satellite processing failed: {exc}",
        ) from exc

    # --- AI Insights ---
    from services.insights import generate_insights

    try:
        insights = generate_insights(
            lake_name=req.lake_name,
            metrics=result["current_metrics"],
            time_series=result["time_series"],
        )
    except Exception:
        from services.insights import _fallback_insights
        insights = _fallback_insights(req.lake_name, result["current_metrics"])

    return {
        "available_dates": result["available_dates"],
        "time_series": result["time_series"],
        "current_metrics": result["current_metrics"],
        "insights": insights,
    }


@app.post("/api/tile-url")
def tile_url(req: TileUrlRequest):
    """
    Generate Sentinel-2 tile URL for a given GeoJSON polygon and viz mode.
    Called immediately when a lake is selected, before full analysis.
    viz options: truecolor, ndwi, turbidity, ndvi, weed
    """
    _require_gee()
    from services.satellite import get_tile_url

    try:
        result = get_tile_url(req.geojson, req.viz)
        if not result:
            raise HTTPException(status_code=404, detail="No Sentinel-2 imagery found for this location")
        return result
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Tile URL generation failed: {exc}") from exc


@app.post("/api/validate-point", response_model=ValidatePointResponse)
def validate_point(req: ValidatePointRequest):
    """
    Validate whether a lat/lon point is on a water body.
    Uses NDWI from latest Sentinel-2 + JRC occurrence as secondary check.
    """
    _require_gee()
    from services.terrain import validate_water_point

    try:
        result = validate_water_point(req.lat, req.lon)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Point validation failed: {exc}") from exc

    return result


@app.post("/api/extract-boundary", response_model=ExtractBoundaryResponse)
def extract_boundary(req: ExtractBoundaryRequest):
    """
    Extract water body boundary from NDWI thresholding around a clicked point.
    Returns GeoJSON FeatureCollection with buffered boundary polygon.
    """
    _require_gee()
    from services.terrain import extract_water_boundary

    try:
        result = extract_water_boundary(req.lat, req.lon, req.buffer_percent)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Boundary extraction failed: {exc}") from exc

    return result


@app.post("/api/terrain", response_model=TerrainResponse)
def terrain(req: TerrainRequest):
    """
    Extract DEM elevation grid and satellite bathymetry for a lake polygon.
    Uses Copernicus GLO-30 DEM + Stumpf log-linear bathymetry from Sentinel-2.
    Returns a grid_size x grid_size elevation and depth grid.
    """
    _require_gee()
    from services.terrain import extract_terrain

    try:
        result = extract_terrain(req.geojson, req.grid_size)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Terrain extraction failed: {exc}") from exc

    return result


@app.post("/api/water-history", response_model=WaterHistoryResponse)
def water_history(req: WaterHistoryRequest):
    """
    Compute monthly water history using JRC MonthlyHistory + Sentinel-2.
    Returns monthly metrics, water area time series, and 32x32 water mask
    grids for 3D time-slider animation.
    """
    _require_gee()
    from services.terrain import get_water_history

    try:
        result = get_water_history(
            req.geojson,
            req.years,
            req.base_volume_mcm,
            req.elevation_grid,
            req.x_coords,
            req.y_coords,
            req.hypsometric_curve,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Water history failed: {exc}") from exc

    return result


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
