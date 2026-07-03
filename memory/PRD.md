# JAL·PATRA — Lake Health Intelligence

## Problem Statement
Social-media–driven website: user clicks a post → enters website → searches an Indian lake → picks boundary → AI analyzes past 5 years of satellite data (surface area, water quality, weed levels, degradation trend) → generates a report with insights and next-step actions.

## Architecture
- Backend: FastAPI + MongoDB
  - `GET /api/lakes/search?q=` — Indian lakes catalog (56 curated)
  - `POST /api/analyze` — generates 5yr time-series + Claude Sonnet 4.5 report; saves to Mongo
  - `GET /api/report/{id}` — retrieve saved report
- Frontend: React + react-leaflet + Recharts + jsPDF
  - `/` Landing (hero, workflow, mission, share)
  - `/analyze` Search + Leaflet map + boundary drawing (auto + manual vertex mode)
  - `/report/:id` Health verdict, charts, findings, root causes, action items, community share card, PDF download

## Integrations
- Claude Sonnet 4.5 via Emergent Universal LLM Key
- Sentinel/Copernicus API: **currently simulated** (deterministic per-lake time-series) — user will provide keys later; structured to swap in real Sentinel Hub / CDSE calls without changing API shape

## Implemented
- 2026-02: MVP complete. End-to-end flow: landing → search → map/boundary → AI analysis → report → PDF/share

## Backlog (P1)
- Real Sentinel Hub / Copernicus integration (user credentials pending)
- Persistent recent-reports gallery on landing (endpoint already exists)
- Emailable/scheduled monitoring for a lake
- Multi-language report (Hindi, Tamil, Kannada)
- Auth + lake-watch subscriptions
