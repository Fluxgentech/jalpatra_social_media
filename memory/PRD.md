# JAL·PATRA — Lake Health Intelligence

## Problem
Social-media-driven site: user clicks a post → clicks a lake on India's map → we validate the water body via satellite → extract boundary → analyze 5-yr history → generate AI action report with bathymetry.

## Architecture — REAL GEE PIPELINE (ported from aquagenapi)
- Backend: FastAPI, no DB, stateless. GEE service-account init (temp file, cached process-wide).
- Datasets (Google Earth Engine ONLY, verified):
  - `COPERNICUS/S2_SR_HARMONIZED` — Sentinel-2 tiles, spectral indices, monthly composites
  - `JRC/GSW1_4/GlobalSurfaceWater` — water validation, boundary fallback
  - `COPERNICUS/DEM/GLO30` — terrain elevation
  - `projects/sat-io/open-datasets/GLOBathy/GLOBathy_bathymetry` — bathymetry / hypsometric curve
  - `NASA/NSIDC/0787/V7` — ICESat-2 ATL13 water elevation
  - OSM Overpass + Nominatim (REST) — named boundaries + reverse geocoding
- Routes: /api/health, /api/validate-point, /api/extract-boundary, /api/analyze, /api/tile-url, /api/terrain, /api/water-history
- AI: Claude Sonnet 4.5 via Emergent Universal LLM Key (fallback to rule-based insights on failure)
- Frontend: React + react-leaflet + Recharts + jsPDF. Custom "JAL·PATRA" landing + click-to-analyze flow + rich report page (metrics, time-series, bathymetry/hypsometric curve, water history, interventions, CSR/ESG opportunity card, PDF download, share).

## Implemented (2026-02)
- MVP with simulated backend (v1) → replaced with real GEE pipeline (v2 - current)
- End-to-end verified: Powai Lake returns 58 real Sentinel-2 scenes, Claude-generated health verdict "critical", 4 interventions.

## Backlog (P1)
- 3D terrain viz (three.js) from GLO-30 DEM + GLOBathy grid (sibling project has it)
- Sentinel-2 tile overlay on Leaflet map via /api/tile-url endpoint
- Recent-analyses persistence (currently sessionStorage only)
- Multi-language reports (Hindi, Kannada, Tamil)
