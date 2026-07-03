import { useEffect, useRef } from 'react';
import { useLakeStore } from '../store/useLakeStore';
import { analyzeLake, apiClient } from '../api/client';
import type { AnalyzeResponse } from '../types';
import { DEMO_TERRAIN_DATA } from '../data/mockData';
import axios from 'axios';

async function fetchOverpassPolygon(osmType: string, osmId: string): Promise<object | null> {
  const type = osmType === 'way' ? 'way' : 'relation';
  const query = `[out:json];${type}(${osmId});(._;>;);out body;`;
  try {
    const res = await axios.get('https://overpass-api.de/api/interpreter', {
      params: { data: query },
      timeout: 15_000,
    });
    const elements: Array<{ type: string; id: number; lat?: number; lon?: number; nodes?: number[] }> = res.data.elements;
    const nodeMap: Record<number, [number, number]> = {};
    for (const el of elements) {
      if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined) {
        nodeMap[el.id] = [el.lon, el.lat];
      }
    }
    const coords: [number, number][] = [];
    for (const el of elements) {
      if (el.type === 'way' && el.nodes) {
        for (const nid of el.nodes) {
          if (nodeMap[nid]) coords.push(nodeMap[nid]);
        }
        break;
      }
    }
    if (coords.length < 3) return null;
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) coords.push(first);
    return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } }] };
  } catch {
    return null;
  }
}

function bboxToGeojson(bbox: [number, number, number, number]): object {
  const [minLat, minLon, maxLat, maxLon] = bbox;
  return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[minLon, minLat], [maxLon, minLat], [maxLon, maxLat], [minLon, maxLat], [minLon, minLat]]] } }] };
}

export function useAnalysis() {
  // Guard: prevent re-entrant / duplicate runs
  const runningRef = useRef(false);

  // Stable function — uses getState() so it never needs reactive deps
  async function runAnalysis() {
    if (runningRef.current) return;
    runningRef.current = true;

    // Always read fresh state — never captured in closure
    const s = useLakeStore.getState();
    const lake = s.selectedLake;
    if (!lake || s.demoMode) { runningRef.current = false; return; }

    s.clearAnalysis();
    s.setLoading(true);
    s.setErrorMessage(null);

    try {
      // Resolve GeoJSON
      let geojson: object = (lake.geojson as object) ?? {};
      const hasGeojson = geojson && typeof geojson === 'object' && 'type' in geojson && (geojson as any).features?.length;
      if (!hasGeojson) {
        if (lake.osmId && lake.osmType) {
          const fetched = await fetchOverpassPolygon(lake.osmType, lake.osmId);
          geojson = fetched ?? bboxToGeojson(lake.bbox);
        } else {
          geojson = bboxToGeojson(lake.bbox);
        }
      }

      useLakeStore.getState().setStatus('loading', 'Analysing satellite data...');

      const now = new Date();
      const end_date = now.toISOString().split('T')[0];
      const start = new Date(now);
      start.setMonth(start.getMonth() - 24);
      const start_date = start.toISOString().split('T')[0];

      const vizModes = ['truecolor', 'ndwi', 'turbidity', 'ndvi', 'weed'] as const;

      // Run all in parallel — each updates the store as soon as it resolves
      const analyzePromise = analyzeLake({ geojson, lake_name: lake.name, start_date, end_date })
        .then((data) => {
          const d = data as AnalyzeResponse;
          useLakeStore.getState().setAvailableDates(d.available_dates);
          useLakeStore.getState().setSelectedDate(d.available_dates[d.available_dates.length - 1] ?? null);
          useLakeStore.getState().setTimeSeries(d.time_series);
          useLakeStore.getState().setMetrics(d.current_metrics);
          useLakeStore.getState().setInsights(d.insights);
          useLakeStore.getState().setTileLayers(d.tile_layers ?? null);
          if (d.sampled_points?.length) useLakeStore.getState().setSatellitePoints(d.sampled_points);
        });

      // Fetch terrain first so its grid + volume can be forwarded to water-history
      const terrainPromise = apiClient.post('/terrain', { geojson, grid_size: 64 })
        .then((r) => {
          const terrainData = (r as any).data;
          useLakeStore.getState().setTerrainData(terrainData);
          return terrainData ?? null;
        })
        .catch((err) => {
          useLakeStore.getState().setTerrainData(DEMO_TERRAIN_DATA);
          console.warn('Terrain fetch failed, using demo data:', err);
          return DEMO_TERRAIN_DATA ?? null;
        });

      const historyPromise = terrainPromise.then((terrainData) =>
        apiClient.post('/water-history', {
          geojson,
          years: 5,
          base_volume_mcm: terrainData?.volume_estimate_mcm ?? null,
          elevation_grid: terrainData?.elevation_grid ?? null,
          x_coords: terrainData?.x_coords ?? null,
          y_coords: terrainData?.y_coords ?? null,
          hypsometric_curve: terrainData?.hypsometric_curve ?? null,
        })
          .then((r) => useLakeStore.getState().setWaterHistory((r as any).data))
          .catch((err) => {
            useLakeStore.getState().setWaterHistory(null);
            console.warn('Water history fetch failed:', err);
          })
      );

      const tilePromises = vizModes.map((viz) =>
        apiClient.post('/tile-url', { geojson, viz })
          .then((r) => {
            const v = { viz, ...(r as any).data };
            if (v.tile_url) {
              useLakeStore.getState().setEagerTiles({
                ...useLakeStore.getState().eagerTiles,
                [viz]: { tile_url: v.tile_url, date: v.date },
              });
            }
          })
          .catch(() => {/* silently skip failed tile */})
      );

      // analyze is critical — let it throw to hit the error handler
      await Promise.all([
        analyzePromise,
        terrainPromise,
        historyPromise,
        ...tilePromises,
      ]);

      useLakeStore.getState().setTilesLoading(false);
      useLakeStore.getState().setStatus('success', 'Analysis complete');
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status === 503) {
        useLakeStore.getState().setErrorMessage('Live satellite processing unavailable — showing demo data');
        useLakeStore.getState().loadDemoData();
        useLakeStore.getState().setDemoMode(true);
      } else {
        const msg = axios.isAxiosError(err)
          ? err.response?.data?.detail ?? err.message
          : err instanceof Error ? err.message : 'Unknown error';
        useLakeStore.getState().setStatus('error', msg);
        useLakeStore.getState().setErrorMessage(msg);
      }
    } finally {
      useLakeStore.getState().setLoading(false);
      runningRef.current = false;
    }
  }

  const selectedLake = useLakeStore((s) => s.selectedLake);
  const boundaryConfirmed = useLakeStore((s) => s.boundaryConfirmed);
  const demoMode = useLakeStore((s) => s.demoMode);

  useEffect(() => {
    if (!demoMode && selectedLake && boundaryConfirmed) {
      runAnalysis();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLake, boundaryConfirmed, demoMode]);

  return { runAnalysis };
}
