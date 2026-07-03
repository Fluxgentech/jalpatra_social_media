import React, { useEffect, useState } from 'react';
import { GeoJSON } from 'react-leaflet';
import type { GeoJsonObject } from 'geojson';
import { useLakeStore } from '../../store/useLakeStore';

// Fetch Overpass API polygon for a lake by OSM ID
async function fetchLakePolygon(osmType: string, osmId: string): Promise<GeoJsonObject | null> {
  const type = osmType === 'way' ? 'way' : osmType === 'relation' ? 'relation' : 'way';
  const query = `[out:json];${type}(${osmId});out geom;`;
  try {
    const res = await fetch(
      `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`
    );
    const data = await res.json();

    if (!data.elements || data.elements.length === 0) return null;

    const el = data.elements[0];
    if (el.type === 'way' && el.geometry) {
      const coords = el.geometry.map((g: { lat: number; lon: number }) => [g.lon, g.lat]);
      return {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [coords],
        },
      } as GeoJsonObject;
    }
    return null;
  } catch {
    return null;
  }
}

const BOUNDARY_STYLE = {
  color: '#0ea5e9',
  weight: 2,
  fillColor: '#0ea5e9',
  fillOpacity: 0.08,
  dashArray: '5 5',
};

const LakeLayer: React.FC = () => {
  const { selectedLake } = useLakeStore();
  const [osmGeojson, setOsmGeojson] = useState<GeoJsonObject | null>(null);

  // Fetch OSM polygon only when there's no directly extracted boundary
  // (avoids rendering two overlapping boundaries on map-click path)
  useEffect(() => {
    const hasDirectGeojson = !!(selectedLake?.geojson as any)?.features?.length;
    if (!selectedLake?.osmId || !selectedLake?.osmType || hasDirectGeojson) {
      setOsmGeojson(null);
      return;
    }
    fetchLakePolygon(selectedLake.osmType, selectedLake.osmId)
      .then((data) => setOsmGeojson(data))
      .catch(() => setOsmGeojson(null));
  }, [selectedLake?.osmId, selectedLake?.osmType, selectedLake?.geojson]);

  // Priority: use the geojson stored on the lake (from map click auto-extract
  // or paint boundary) — this is the actual boundary used for analysis.
  // Fall back to OSM polygon fetched by osmId.
  const directGeojson = selectedLake?.geojson as GeoJsonObject | null | undefined;

  const geojsonToRender: GeoJsonObject | null = directGeojson || osmGeojson;

  if (!geojsonToRender) return null;

  // Use a stable key so React re-mounts the GeoJSON layer when the boundary changes
  const key = selectedLake
    ? `${selectedLake.centroid[0]}-${selectedLake.centroid[1]}-${!!directGeojson}`
    : 'none';

  return (
    <GeoJSON
      key={key}
      data={geojsonToRender}
      style={BOUNDARY_STYLE}
    />
  );
};

export default LakeLayer;
