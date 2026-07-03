# WRI Lake Intelligence

A satellite-based freshwater lake monitoring platform that delivers real-time water quality assessment, historical trend analysis, bathymetry estimation, and AI-powered conservation recommendations — built for NGOs and CSR teams evaluating lake rejuvenation projects across India.

---

## Table of Contents

- [Overview](#overview)
- [Problem Statement](#problem-statement)
- [Use Cases](#use-cases)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [API Reference](#api-reference)
- [Data Sources](#data-sources)
- [AI & ML Components](#ai--ml-components)
- [Project Structure](#project-structure)
- [Setup & Installation](#setup--installation)
- [Environment Variables](#environment-variables)
- [Demo Mode](#demo-mode)

---

## Overview

WRI Lake Intelligence enables users to click any point on a map of India, automatically detect if it falls on a water body, extract its boundary from satellite imagery, and run a full suite of water quality analyses — all without any ground sensors or field surveys. The platform processes Sentinel-2 satellite data via Google Earth Engine and generates actionable insights using OpenAI's GPT-4o-mini.

The platform was built for the **WRI India Hackathon** and targets organizations working on urban lake conservation, ESG reporting, and freshwater resource management.

---

## Problem Statement

India has over 5 million lakes and water bodies, but:

- **Ground monitoring is expensive and patchy** — most lakes have no sensors or regular surveys.
- **NGOs and CSR teams lack data** to prioritize which lakes need restoration and what interventions are needed.
- **Water quality degradation is often invisible** until it's severe — eutrophication, algal blooms, siltation, and weed overgrowth go undetected.
- **ESG/BRSR reporting frameworks** require verifiable, quantified environmental impact data that is hard to gather at scale.

WRI Lake Intelligence solves this by turning freely available satellite imagery into actionable conservation intelligence, accessible to anyone with a browser.

---

## Use Cases

| Stakeholder | Use Case |
|---|---|
| **CSR Teams** | Identify and prioritize lakes for corporate-funded rejuvenation. Get investment range estimates (in ₹ crore) and ESG alignment analysis. |
| **NGOs & Conservation Groups** | Monitor lake health over time, detect early signs of degradation, and plan targeted interventions. |
| **Urban Local Bodies** | Track encroachment, weed coverage, and siltation levels in city lakes. |
| **Environmental Researchers** | Access 5-year historical water area, quality metrics, and bathymetry data for any lake in India. |
| **BRSR/ESG Reporters** | Generate verifiable, satellite-backed water body health data to include in sustainability reports. |

---

## Features

### 1. Lake Localization & Boundary Extraction
- Click any point on an interactive map to select a lake
- Multi-source validation: NDWI (satellite), JRC occurrence layer, and OpenStreetMap tags
- Automatic boundary extraction from Sentinel-2 imagery using NDWI thresholding and morphological refinement
- Manual boundary drawing using polygon tool
- Reverse geocoding to automatically name the lake

### 2. Water Quality Analysis (7 Satellite Indices)
Real-time computation from Sentinel-2 SR imagery:

| Index | Bands Used | What It Measures |
|---|---|---|
| **NDWI** | B3, B8 | Water presence and health |
| **Turbidity** | B11, B4 | Water clarity / sediment load |
| **BGA** | B5, B4 | Blue-green algae / cyanobacteria |
| **Chlorophyll** | B5, B3 | Algal activity |
| **TSS** | B12, B4 | Total suspended solids / siltation |
| **NDVI** | B8, B4 | Aquatic weed coverage |
| **Clarity** | B2, B4 | Optical water clarity |

### 3. 24-Month Time Series Analysis
- Monthly satellite measurements for up to 24 months
- Interactive time series chart with selectable metrics
- Trend classification: improving / degrading / stable
- Cloud-filtered imagery (< 70% cloud cover threshold)
- Date selector to view conditions on specific historical dates

### 4. 3D Terrain & Bathymetry
- Elevation data from Copernicus GLO-30 DEM
- **3-source bathymetry pipeline** for physically accurate depth:
  1. **GLOBathy** (primary) — global pre-computed lake basin bathymetry at 30m resolution
  2. **Stumpf log-linear model** (fallback) — optical satellite-derived depth estimate
  3. **DEM terrain integration** (last resort) — boundary elevation contour estimation
- Hypsometric curve built from GLOBathy: maps water surface elevation → area → volume
- 64×64 elevation, depth, and GLOBathy grids
- Volume estimation in MCM (Million Cubic Meters) — terrain-integrated, not linear scaling
- Maximum depth estimation
- Interactive 3D visualization with rotation, zoom, and time-slider animation
- Full capacity and current volume displayed dynamically per month

### 5. Water History & Animation
- 5-year monthly water area tracking from JRC Monthly History dataset
- **Monthly volume estimation** using hypsometric curve + ICESat-2 water levels (when available)
- **ICESat-2 ATL13** (NASA photon-counting lidar) — actual measured water surface elevation per month
- **Cloud confidence flagging** — months with >40% cloud cover marked as low-confidence
- 32×32 water mask frames for time-slider animation
- Weed coverage percentage trends
- Silt index over time
- Visual playback of lake extent changes with volume tracking

### 6. AI-Powered Insights
- GPT-4o-mini generates contextual health assessment in plain language
- Tailored for Indian NGO/CSR decision-making context
- Recommended interventions ranked by priority
- CSR investment opportunity with ₹ crore range estimates
- ESG and BRSR framework alignment analysis
- Health classification: good / moderate / poor / critical
- Rule-based fallback when OpenAI API is unavailable

### 7. Satellite Visualization Overlays
- True color Sentinel-2 imagery
- NDWI water index heatmap
- Turbidity overlay
- NDVI vegetation coverage
- Weed distribution map

### 8. Demo Mode
- Pre-loaded full analysis for Powai Lake, Mumbai
- All features accessible without Google Earth Engine credentials
- Ideal for presentations and evaluation

---

## Tech Stack

### Frontend

| Technology | Version | Role |
|---|---|---|
| React | 18.3.1 | UI framework |
| TypeScript | — | Type safety |
| Vite | — | Build tool, dev server, HMR |
| TailwindCSS | 3.4.13 | Utility-first styling |
| Leaflet + react-leaflet | 1.9.4 / 4.2.1 | 2D interactive map |
| Three.js + @react-three/fiber | 0.169.0 | 3D terrain visualization |
| @react-three/drei | — | 3D helpers and controls |
| Recharts | 2.12.7 | Time series charts |
| Zustand | 5.0.1 | Lightweight state management |
| Axios | 1.7.7 | HTTP client |
| date-fns | 3.6.0 | Date formatting utilities |
| osmtogeojson | 3.0.0-beta.5 | OSM to GeoJSON conversion |

### Backend

| Technology | Version | Role |
|---|---|---|
| FastAPI | 0.115.0 | REST API framework |
| Uvicorn | 0.32.0 | ASGI server |
| Pydantic | 2.9.0 | Request/response validation |
| NumPy | 1.26.2 | Numerical computation |
| Pandas | 2.1.3 | Data manipulation |
| SciPy | 1.11.4 | Scientific computations |
| Python-dotenv | 1.0.1 | Environment configuration |

### Satellite & Geospatial

| Technology | Role |
|---|---|
| Google Earth Engine (GEE) | Sentinel-2 imagery processing and analysis |
| geemap 0.35.0 | Python wrapper for GEE geospatial workflows |
| Sentinel-2 SR Harmonized | Multispectral satellite imagery (10–60m resolution) |
| JRC Global Surface Water | Historical water occurrence and extent data |
| Copernicus GLO-30 DEM | Digital elevation model (30m resolution) |
| GLOBathy | Global lake basin bathymetry — hypsometric curve generation |
| ICESat-2 ATL13 (NASA/NSIDC) | Photon-counting lidar water surface elevation |

### External Services

| Service | Role |
|---|---|
| OpenAI GPT-4o-mini | AI-generated conservation insights |
| Nominatim (OpenStreetMap) | Reverse geocoding for lake name identification |
| Overpass API (OpenStreetMap) | Water body type validation |

---

## Architecture

### System Flow

```
┌──────────────────────────────────────────────────────────┐
│                        FRONTEND                          │
│                                                          │
│  [Step 1: Locate]  →  [Step 2: Boundary]  →  [Step 3: Process]  →  [Step 4: Results] │
│                                                          │
│  User clicks map      Confirm/draw         Loading       Metrics, Charts, 3D, AI     │
│  → validatePoint()    boundary             animation     Insights, History            │
└──────────────────────────────────────────────────────────┘
            │                    │                    │
            ▼                    ▼                    ▼
┌──────────────────────────────────────────────────────────┐
│                       BACKEND (FastAPI)                  │
│                                                          │
│  POST /api/validate-point   POST /api/extract-boundary   │
│  POST /api/tile-url         POST /api/analyze            │
│  POST /api/terrain          POST /api/water-history      │
└──────────────────────────────────────────────────────────┘
            │                    │                    │
            ▼                    ▼                    ▼
┌──────────────┐    ┌─────────────────┐    ┌──────────────────┐
│   satellite  │    │    terrain      │    │    insights      │
│   service    │    │    service      │    │    service       │
│              │    │                 │    │                  │
│ Sentinel-2   │    │ Copernicus DEM  │    │ OpenAI GPT-4o    │
│ NDWI/BGA/    │    │ GLOBathy Bathy- │    │ mini + fallback  │
│ Chl/Turb/TSS │    │ metry + ICESat2 │    │ rule-based       │
└──────┬───────┘    └────────┬────────┘    └───────┬──────────┘
       │                     │                     │
       ▼                     ▼                     ▼
┌──────────────────────────────────────────────────────────┐
│               Google Earth Engine API                    │
│  Sentinel-2 SR  │  JRC Water  │  Copernicus GLO-30       │
│  GLOBathy       │  ICESat-2 ATL13 (NASA/NSIDC/0787/V7)   │
└──────────────────────────────────────────────────────────┘
```

### Data Flow

1. **User clicks a point on the map** → frontend calls `POST /api/validate-point`
2. **Backend validates** using NDWI (GEE), JRC occurrence layer, and OSM Overpass tags
3. **User confirms location** → frontend calls `POST /api/extract-boundary`
4. **Backend runs NDWI thresholding** + morphological operations to extract GeoJSON polygon
5. **User triggers analysis** → frontend calls `POST /api/analyze`, `POST /api/terrain`, `POST /api/water-history` in parallel
6. **Backend runs satellite processing** (Sentinel-2, 24 months), terrain extraction (DEM + bathymetry), and water history (5 years, JRC)
7. **AI insights generated** alongside satellite processing via OpenAI API
8. **All results streamed to frontend** → Zustand state updates → components re-render

---

## API Reference

### `GET /api/health`
Health check.

```json
{ "status": "ok" }
```

---

### `POST /api/validate-point`
Check if a lat/lon point falls on a water body.

**Request:**
```json
{ "lat": 19.087, "lon": 72.906 }
```

**Response:**
```json
{
  "is_water": true,
  "water_type": "lake",
  "ndwi_value": 0.32,
  "jrc_occurrence": 85,
  "suggested_name": "Powai Lake"
}
```

---

### `POST /api/extract-boundary`
Extract water body boundary polygon from a point.

**Request:**
```json
{ "lat": 19.087, "lon": 72.906, "buffer_percent": 10 }
```

**Response:**
```json
{
  "geojson": { "type": "Feature", "geometry": {...} },
  "area_km2": 2.3,
  "centroid": [72.906, 19.087],
  "bbox": [72.89, 19.07, 72.92, 19.10]
}
```

---

### `POST /api/analyze`
Full satellite water quality analysis (main endpoint).

**Request:**
```json
{
  "geojson": { "type": "Feature", "geometry": {...} },
  "lake_name": "Powai Lake",
  "start_date": "2023-04-08",
  "end_date": "2025-04-08"
}
```

**Response:**
```json
{
  "available_dates": ["2025-03-15", "2025-02-20", ...],
  "time_series": [
    {
      "date": "2025-03-15",
      "ndwi_mean": 0.35,
      "turbidity_mean": 0.03,
      "bga_mean": 0.05,
      "chl_mean": 0.08,
      "tss_mean": 0.06,
      "ndvi_mean": 0.12,
      "clarity_mean": 0.67
    }
  ],
  "current_metrics": {
    "ndwi_mean": 0.35,
    "turbidity_mean": 0.03,
    "sample_count": 1250,
    "cloud_cover": 12.5,
    "date": "2025-03-15"
  },
  "insights": {
    "health": "Lake exhibits healthy open water conditions...",
    "health_status": "good",
    "interventions": ["Establish invasive species monitoring..."],
    "csr_opportunity": "CSR investment of ₹5-10 crore recommended..."
  }
}
```

---

### `POST /api/tile-url`
Get a Sentinel-2 visualization tile URL for map overlay.

**Request:**
```json
{ "geojson": {...}, "viz": "ndwi" }
```
`viz` options: `truecolor` | `ndwi` | `turbidity` | `ndvi` | `weed`

---

### `POST /api/terrain`
Extract elevation and bathymetry grids.

**Request:**
```json
{ "geojson": {...}, "grid_size": 64 }
```

**Response:**
```json
{
  "elevation_grid": [[...64x64 floats...]],
  "bathymetry_grid": [[...64x64 floats or null...]],
  "globathy_grid": [[...64x64 floats or null...]],
  "max_depth_m": 8.4,
  "volume_estimate_mcm": 0.47,
  "elevation_min": 9.2,
  "elevation_max": 15.8,
  "water_surface_elevation": 14.2,
  "hypsometric_curve": [
    { "elevation_m": 10.5, "area_km2": 0.12, "volume_mcm": 0.03 },
    { "elevation_m": 12.0, "area_km2": 1.80, "volume_mcm": 0.31 }
  ],
  "bathymetry_source": "globathy"
}
```
`bathymetry_source` values: `"globathy"` | `"stumpf"` | `"none"`

---

### `POST /api/water-history`
Get 5-year monthly water history and mask frames.

**Request:**
```json
{
  "geojson": {...},
  "years": 5,
  "base_volume_mcm": 0.47,
  "elevation_grid": [[...64x64...]],
  "x_coords": [...],
  "y_coords": [...],
  "hypsometric_curve": [
    { "elevation_m": 10.5, "area_km2": 0.12, "volume_mcm": 0.03 }
  ]
}
```
Pass `elevation_grid`, `x_coords`, `y_coords`, and `hypsometric_curve` from the `/api/terrain` response for accurate volume estimation. All are optional — omitting them falls back to linear scaling.

**Response:**
```json
{
  "monthly_data": [
    {
      "date": "2020-01",
      "water_area_km2": 2.1,
      "water_fraction": 0.87,
      "ndwi_mean": 0.31,
      "ndvi_mean": 0.08,
      "turbidity_mean": 0.04,
      "clarity_index": 0.65,
      "silt_index": 0.12,
      "volume_mcm": 0.41,
      "cloud_cover_pct": 12.5,
      "low_confidence": false,
      "water_surface_elev_m": 14.1,
      "elev_source": "icesat2"
    }
  ],
  "water_masks": [
    { "date": "2020-01", "water_fraction_grid": [[...32x32 floats...]] }
  ],
  "summary": {
    "trend": "stable",
    "max_area_km2": 2.4,
    "min_area_km2": 1.9,
    "max_volume_mcm": 0.47,
    "min_volume_mcm": 0.18
  }
}
```
`elev_source` values: `"icesat2"` (ICESat-2 measured) | `"ndwi_derived"` (hypsometric inversion from area) | `null` (linear fallback)

---

## Data Sources

| Dataset | Provider | Resolution | Usage |
|---|---|---|---|
| Sentinel-2 SR Harmonized | ESA / Copernicus | 10–60m | Water quality indices, optical bathymetry |
| JRC Global Surface Water | European Commission JRC | 30m | Water occurrence, history, validation |
| Copernicus GLO-30 DEM | Copernicus | 30m | Elevation, terrain visualization, volume |
| GLOBathy | HydroLAKES / sat-io (GEE) | 30m | Lake basin bathymetry for hypsometric curve |
| ICESat-2 ATL13 | NASA / NSIDC | Along-track | Monthly water surface elevation (h_ortho) |
| OpenStreetMap | OSM Contributors | Vector | Water body type validation, naming |

---

## AI & ML Components

### OpenAI GPT-4o-mini (Insights)
The insights service sends satellite metrics and 24-month time series to GPT-4o-mini with a structured prompt. The model returns:
- A plain-language health narrative targeted at Indian CSR decision-makers
- 3–5 prioritized intervention recommendations
- A CSR investment opportunity with ₹ crore range
- ESG/BRSR alignment analysis

**Fallback:** If the OpenAI API is unavailable, the service uses a rule-based scoring system based on NDWI, turbidity, and BGA thresholds to generate a health classification and generic recommendations.

### Satellite Spectral Indices
All indices are computed over Sentinel-2 Band 30m grids using Google Earth Engine:

```python
NDWI    = (B3 - B8) / (B3 + B8)      # Water index
BGA     = (B5 - B4) / (B5 + B4)      # Blue-green algae proxy
Chl     = (B5 - B3) / (B5 + B3)      # Chlorophyll proxy
Turbidity = (B11 - B4) / (B11 + B4)  # Turbidity
TSS     = (B12 - B4) / (B12 + B4)    # Total suspended solids
NDVI    = (B8 - B4) / (B8 + B4)      # Vegetation / weed cover
Clarity = B2 / (B2 + B4)             # Optical clarity
```

### Bathymetry Pipeline (3-Source)

Volume estimation uses a physics-based 3-source pipeline with the following priority:

1. **GLOBathy** (`projects/sat-io/open-datasets/GLOBathy/GLOBathy_bathymetry`, primary) — pre-computed global lake basin depth at 30m, derived from HydroLAKES morphometry. Sampled on the same 64×64 grid as the DEM. Used to build a **hypsometric curve** (elevation → area → volume lookup table) that makes all monthly volume estimates terrain-consistent.

2. **Stumpf log-linear model** (optical fallback) — depth estimated from `ln(B2) / ln(B3)` ratio when GLOBathy has no coverage for a lake.

3. **DEM terrain integration** (last resort) — volume from boundary elevation contours when neither bathymetry source returns data.

### ICESat-2 ATL13 Water Level
The NASA ICESat-2 photon-counting lidar (`NASA/NSIDC/0787/V7`) measures actual water surface elevations per satellite pass (~91-day repeat). For months where a pass is available, the measured `h_ortho` elevation is fed into the hypsometric curve to compute volume directly — no inference needed. For other months, the NDWI-derived water area fraction drives a hypsometric inversion to estimate volume.

---

## Project Structure

```
wri_hackathon/
├── frontend/
│   ├── src/
│   │   ├── App.tsx                   # Main flow orchestration
│   │   ├── api/client.ts             # Axios API client
│   │   ├── types/index.ts            # TypeScript data models
│   │   ├── store/useLakeStore.ts     # Zustand state management
│   │   ├── hooks/
│   │   │   ├── useAnalysis.ts        # Analysis orchestration
│   │   │   └── useNominatim.ts       # Reverse geocoding
│   │   ├── data/mockData.ts          # Demo data (Powai Lake)
│   │   └── components/
│   │       ├── layout/               # Stepper, screens, header
│   │       ├── map/                  # MapView, TerrainView3D, drawing tools
│   │       ├── analysis/             # Metrics, charts, bathymetry, history
│   │       ├── insights/             # AI insights panel
│   │       └── search/               # Lake search autocomplete
│   ├── package.json
│   └── vite.config.ts                # Dev server + API proxy config
│
└── backend/
    ├── main.py                       # FastAPI routes
    ├── models.py                     # Pydantic request/response models
    ├── services/
    │   ├── satellite.py              # Earth Engine satellite processing
    │   ├── terrain.py                # DEM, bathymetry, water history
    │   └── insights.py               # OpenAI insights + fallback
    ├── requirements.txt
    └── .env.example
```

---

## Setup & Installation

### Prerequisites
- Python 3.10+
- Node.js 18+
- Google Earth Engine service account with access to GEE datasets
- OpenAI API key

### Backend

```bash
cd backend

# Create and activate virtual environment
python -m venv .venv
source .venv/bin/activate  # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your credentials (see Environment Variables below)

# Start backend
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start dev server (proxies /api to localhost:8000)
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Environment Variables

Create `backend/.env` with the following:

```env
# Google Earth Engine service account JSON (single line, stringified)
EARTH_ENGINE_SERVICE_ACCOUNT={"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}

# OpenAI API key for AI-powered insights
OPENAI_API_KEY=sk-...
```

If `EARTH_ENGINE_SERVICE_ACCOUNT` is not set or authentication fails, the backend returns HTTP 503, and the frontend automatically switches to **Demo Mode**.

---

## Demo Mode

When GEE credentials are not available, the frontend loads pre-computed analysis data for **Powai Lake, Mumbai**. All features are accessible:

- Full metrics panel with real historical values
- Interactive time series chart
- 3D terrain and bathymetry visualization
- Water history animation
- AI-generated conservation insights

Demo mode is useful for presentations, evaluations, and development without satellite API access. Toggle it from the header using the **Demo** button.

---

## License

Built for the WRI India Hackathon. Contact the project team for usage permissions.
