"""
JAL·PATRA Lake Intelligence — FastAPI backend.
Real GEE pipeline: Sentinel-2 + JRC + GLO-30 DEM + GLOBathy + ICESat-2.
Ported from aquagenapi trial project.
"""

import os
import logging
from datetime import datetime, timedelta
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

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

app = FastAPI(title="JAL·PATRA Lake Intelligence API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


def _require_gee():
    if not os.getenv("EARTH_ENGINE_SERVICE_ACCOUNT", "").strip():
        raise HTTPException(status_code=503, detail="GEE credentials not configured.")


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "jalpatra-lake-intelligence"}


@app.get("/api/")
def root():
    return {"service": "JAL·PATRA Lake Intelligence API", "status": "ok"}


@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    _require_gee()
    end_date = req.end_date or datetime.utcnow().strftime("%Y-%m-%d")
    start_date = req.start_date or (datetime.utcnow() - timedelta(days=730)).strftime("%Y-%m-%d")

    from services.satellite import process_lake

    try:
        result = process_lake(req.geojson, start_date, end_date)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("analyze failed")
        raise HTTPException(status_code=500, detail=f"Satellite processing failed: {exc}") from exc

    from services.insights import generate_insights, _fallback_insights
    try:
        insights = generate_insights(
            lake_name=req.lake_name,
            metrics=result["current_metrics"],
            time_series=result["time_series"],
        )
    except Exception:
        logger.exception("insights failed, using fallback")
        insights = _fallback_insights(req.lake_name, result["current_metrics"])

    return {
        "available_dates": result["available_dates"],
        "time_series": result["time_series"],
        "current_metrics": result["current_metrics"],
        "insights": insights,
    }


@app.post("/api/tile-url")
def tile_url(req: TileUrlRequest):
    _require_gee()
    from services.satellite import get_tile_url
    try:
        result = get_tile_url(req.geojson, req.viz)
        if not result:
            raise HTTPException(status_code=404, detail="No Sentinel-2 imagery found")
        return result
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Tile URL generation failed: {exc}") from exc


@app.post("/api/validate-point", response_model=ValidatePointResponse)
def validate_point(req: ValidatePointRequest):
    _require_gee()
    from services.terrain import validate_water_point
    try:
        return validate_water_point(req.lat, req.lon)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Point validation failed: {exc}") from exc


@app.post("/api/extract-boundary", response_model=ExtractBoundaryResponse)
def extract_boundary(req: ExtractBoundaryRequest):
    _require_gee()
    from services.terrain import extract_water_boundary
    try:
        return extract_water_boundary(req.lat, req.lon, req.buffer_percent)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Boundary extraction failed: {exc}") from exc


@app.post("/api/terrain", response_model=TerrainResponse)
def terrain(req: TerrainRequest):
    _require_gee()
    from services.terrain import extract_terrain
    try:
        return extract_terrain(req.geojson, req.grid_size)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Terrain extraction failed: {exc}") from exc


@app.post("/api/water-history", response_model=WaterHistoryResponse)
def water_history(req: WaterHistoryRequest):
    _require_gee()
    from services.terrain import get_water_history
    try:
        return get_water_history(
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
