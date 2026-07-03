"""
JAL·PATRA Lake Intelligence — FastAPI backend.
Real GEE pipeline: Sentinel-2 + JRC + GLO-30 DEM + GLOBathy + ICESat-2.
Ported from aquagenapi trial project.
"""

import os
import logging
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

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

# Mongo
mongo_url = os.environ["MONGO_URL"]
_mongo = AsyncIOMotorClient(mongo_url)
db = _mongo[os.environ["DB_NAME"]]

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


from lakes_data import search_lakes as _search_curated_lakes  # noqa: E402


@app.get("/api/lakes/search")
def lakes_search(q: str = "", limit: int = 10):
    """Hybrid lake search: curated Indian lakes + Open-Meteo geocoding fallback.

    Curated list of famous Indian lakes is matched first (fast, always available).
    Any remaining slots are filled by Open-Meteo Geocoding API (free, no key,
    reliable from server environments) restricted to India.
    """
    if not q or not q.strip():
        return {"query": q, "results": []}

    query = q.strip()
    results: list[dict] = []
    seen: set[tuple[float, float]] = set()

    # 1) Curated Indian lakes (highest priority)
    for lake in _search_curated_lakes(query, limit=limit):
        key = (round(lake["lat"], 3), round(lake["lng"], 3))
        if key in seen:
            continue
        seen.add(key)
        results.append({
            "name": lake["name"],
            "state": lake.get("state") or "India",
            "lat": float(lake["lat"]),
            "lng": float(lake["lng"]),
            "display": f'{lake["name"]}, {lake.get("state", "India")}',
            "type": "lake",
            "importance": 1.0,
        })

    # 2) Fallback: Open-Meteo Geocoding (populated places / GeoNames features)
    if len(results) < limit:
        import requests as _rq
        try:
            r = _rq.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={
                    "name": query,
                    "count": max(10, limit),
                    "language": "en",
                    "format": "json",
                },
                headers={"User-Agent": "JAL-PATRA/1.0"},
                timeout=6,
            )
            r.raise_for_status()
            data = r.json() or {}
            items = [it for it in (data.get("results") or []) if it.get("country_code") == "IN"]
        except Exception as exc:
            logger.warning("open-meteo geocoding failed: %s", exc)
            items = []

        for it in items:
            if len(results) >= limit:
                break
            lat = float(it.get("latitude"))
            lng = float(it.get("longitude"))
            key = (round(lat, 3), round(lng, 3))
            if key in seen:
                continue
            seen.add(key)
            state = it.get("admin1") or it.get("admin2") or "India"
            fc = (it.get("feature_code") or "").upper()
            # GeoNames feature codes for water: LK (lake), LKS, RSV (reservoir), STM (stream), etc.
            is_water = fc.startswith("LK") or fc in {"RSV", "RSVI", "LGN", "LGNS", "LK", "STMI"}
            type_label = "lake" if is_water else (it.get("feature_code") or "place").lower()
            display_bits = [it.get("name", query), state, "India"]
            results.append({
                "name": it.get("name") or query,
                "state": state,
                "lat": lat,
                "lng": lng,
                "display": ", ".join([b for b in display_bits if b]),
                "type": type_label,
                "importance": 0.5,
            })

    return {"query": q, "results": results[:limit]}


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



# ---------- Report persistence ----------
from pydantic import BaseModel
from typing import Optional as _Optional


class SaveReportRequest(BaseModel):
    lake_name: str
    point: dict
    boundary: dict
    validation: _Optional[dict] = None
    result: dict


@app.post("/api/reports")
async def save_report(req: SaveReportRequest):
    report_id = str(uuid.uuid4())
    doc = {
        "id": report_id,
        "lake_name": req.lake_name,
        "point": req.point,
        "boundary": req.boundary,
        "validation": req.validation,
        "result": req.result,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.reports.insert_one(doc)
    return {"id": report_id, "created_at": doc["created_at"]}


@app.get("/api/reports/{report_id}")
async def get_report(report_id: str):
    doc = await db.reports.find_one({"id": report_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Report not found")
    return doc


@app.get("/api/reports")
async def list_reports(limit: int = 20):
    docs = await db.reports.find(
        {}, {"_id": 0, "id": 1, "lake_name": 1, "created_at": 1, "point": 1,
             "result.insights.health_status": 1}
    ).sort("created_at", -1).to_list(limit)
    return docs
