# JAL·PATRA — Lake Health Intelligence

## Problem
Social-media-driven site: user clicks a post → clicks a lake on India's map (or searches) → we validate the water body via satellite → extract boundary → analyze 5-yr history → generate AI action report with 3D bathymetry.

## Architecture — REAL GEE PIPELINE (ported from aquagenapi)
- Backend: FastAPI + MongoDB. GEE service-account init (temp file, cached process-wide).
- Datasets (Google Earth Engine ONLY, verified):
  - `COPERNICUS/S2_SR_HARMONIZED` — Sentinel-2 tiles, spectral indices, monthly composites
  - `JRC/GSW1_4/GlobalSurfaceWater` — water validation, boundary fallback
  - `COPERNICUS/DEM/GLO30` — terrain elevation
  - `projects/sat-io/open-datasets/GLOBathy/GLOBathy_bathymetry` — bathymetry / hypsometric curve
  - `NASA/NSIDC/0787/V7` — ICESat-2 ATL13 water elevation
- Geocoding: Curated Indian lakes (`lakes_data.py`, ~40 famous lakes) + Open-Meteo Geocoding fallback (India-filtered). Nominatim removed — the shared pod IP is 429-blocked permanently by OSM.
- Routes: /api/health, /api/lakes/search, /api/validate-point, /api/extract-boundary, /api/analyze, /api/tile-url, /api/terrain, /api/water-history, /api/reports (POST/GET/LIST)
- AI: Claude Sonnet 4.5 via Emergent Universal LLM Key (fallback to rule-based insights on failure)
- Frontend: React 19 + react-leaflet + Recharts + jsPDF + **vanilla three.js** (Terrain3D component). Landing → Analyze (search+click+edit) → Report (metrics, time-series, 3D bathymetry, water history, interventions, PDF).
- **Do NOT install `@react-three/fiber`** — it fatally crashes React 19 (`ReactCurrentOwner` missing).

## Implemented
- 2026-02: MVP with simulated backend → replaced with real GEE pipeline (v2)
- 2026-02: End-to-end verified: Powai Lake returns 58 real Sentinel-2 scenes, Claude-generated verdict + 4 interventions
- 2026-02: Boundary editing (append vertex / undo / clear / restore auto)
- 2026-02: MongoDB report persistence, shareable /report/:id URLs, PDF download
- 2026-07-03: **Fixed P0** — Lake search suggestions broken due to Nominatim 429-block; replaced with hybrid curated lakes + Open-Meteo Geocoding
- 2026-07-03: **P1** — Live Sentinel-2 tile overlay wired into Analyze map (with show/hide toggle)
- 2026-07-03: **P1** — Re-introduced 3D bathymetry via vanilla three.js in Terrain3D.jsx (drag-to-rotate, auto-rotate, water surface plane, color ramp deep→shore→land)
- 2026-07-03: **P2** — `mean_depth_m` verified rendering on Report page

## Backlog
### P2 (Next)
- Draggable boundary vertices on Leaflet map (currently only append/undo)
- Public embed URL `/embed/report/:id` for iframing into municipal dashboards

### P3 (Future)
- Recent-analyses list on landing page
- Multi-language reports (Hindi, Kannada, Tamil)
- Compare-two-lakes side-by-side view
- Historical timeline scrubber on the map (Sentinel-2 monthly composites)
- Alerts / RSS feed of newly analyzed lakes (for social sharing)

## Key Files
- `/app/backend/server.py` — FastAPI routes
- `/app/backend/lakes_data.py` — curated Indian lakes for search
- `/app/backend/services/{satellite,terrain,insights}.py` — GEE + AI pipeline
- `/app/frontend/src/pages/{Landing,Analyze,Report}.jsx`
- `/app/frontend/src/components/{LakeMap,Terrain3D}.jsx`
- `/app/backend/tests/test_lake_apis.py` — pytest regression suite

## Env Vars (backend/.env)
- `MONGO_URL`, `DB_NAME` — MongoDB
- `EARTH_ENGINE_SERVICE_ACCOUNT` — GEE JSON (as string)
- `EMERGENT_LLM_KEY` — Emergent Universal LLM Key (Claude access)
