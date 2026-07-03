from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Any
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from lakes_data import INDIAN_LAKES, search_lakes
from satellite_sim import generate_timeseries, compute_summary
from ai_report import generate_lake_report

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="Lake Health API")
api_router = APIRouter(prefix="/api")


# ---------- Models ----------
class LakeInfo(BaseModel):
    name: str
    state: str
    lat: float
    lng: float
    area_km2: float
    type: str


class SearchResponse(BaseModel):
    query: str
    results: List[LakeInfo]


class BoundaryPoint(BaseModel):
    lat: float
    lng: float


class AnalyzeRequest(BaseModel):
    lake_name: str
    state: Optional[str] = ""
    lat: float
    lng: float
    area_km2: Optional[float] = None
    boundary: Optional[List[BoundaryPoint]] = None  # user-drawn polygon
    contact_email: Optional[str] = None


class Report(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    lake_name: str
    state: str
    lat: float
    lng: float
    area_km2: float
    boundary: List[BoundaryPoint] = []
    timeseries: List[dict]
    summary: dict
    ai_analysis: dict
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ---------- Routes ----------
@api_router.get("/")
async def root():
    return {"service": "Lake Health API", "status": "ok"}


@api_router.get("/lakes/search", response_model=SearchResponse)
async def lakes_search(q: str = "", limit: int = 15):
    results = search_lakes(q, limit=limit)
    return {"query": q, "results": results}


@api_router.get("/lakes/all", response_model=List[LakeInfo])
async def lakes_all():
    return INDIAN_LAKES


def _polygon_area_km2(points: List[BoundaryPoint]) -> float:
    """Rough spherical polygon area via shoelace in degrees → km² approximation."""
    if not points or len(points) < 3:
        return 0.0
    # simple planar approx (fine for small polygons)
    lat_mean = sum(p.lat for p in points) / len(points)
    coslat = max(0.1, abs(__import__("math").cos(__import__("math").radians(lat_mean))))
    area = 0.0
    n = len(points)
    for i in range(n):
        j = (i + 1) % n
        area += (points[i].lng * points[j].lat - points[j].lng * points[i].lat)
    area_deg2 = abs(area) / 2.0
    # 1 deg lat ≈ 111 km, 1 deg lng ≈ 111*coslat km
    return area_deg2 * 111.0 * 111.0 * coslat


@api_router.post("/analyze", response_model=Report)
async def analyze_lake(req: AnalyzeRequest):
    # Determine effective area
    effective_area = req.area_km2 or 0
    if req.boundary and len(req.boundary) >= 3:
        drawn_area = _polygon_area_km2(req.boundary)
        if drawn_area > 0:
            effective_area = drawn_area
    if not effective_area or effective_area <= 0:
        effective_area = 5.0  # default 5 km² fallback

    ts = generate_timeseries(req.lake_name, req.lat, req.lng, effective_area, years=5)
    summary = compute_summary(ts)

    session_id = str(uuid.uuid4())
    try:
        ai_analysis = await generate_lake_report(
            lake_name=req.lake_name,
            state=req.state or "India",
            summary=summary,
            timeseries=ts,
            session_id=session_id,
        )
    except Exception as e:
        logging.exception("AI analysis failed")
        raise HTTPException(status_code=502, detail=f"AI analysis failed: {e}")

    report = Report(
        lake_name=req.lake_name,
        state=req.state or "",
        lat=req.lat,
        lng=req.lng,
        area_km2=round(effective_area, 4),
        boundary=req.boundary or [],
        timeseries=ts,
        summary=summary,
        ai_analysis=ai_analysis,
    )

    doc = report.model_dump()
    await db.reports.insert_one(doc)
    return report


@api_router.get("/report/{report_id}", response_model=Report)
async def get_report(report_id: str):
    doc = await db.reports.find_one({"id": report_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Report not found")
    return doc


@api_router.get("/reports/recent")
async def recent_reports(limit: int = 10):
    docs = await db.reports.find(
        {},
        {"_id": 0, "id": 1, "lake_name": 1, "state": 1, "summary.health_score": 1, "summary.health_status": 1, "created_at": 1},
    ).sort("created_at", -1).to_list(limit)
    return docs


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
