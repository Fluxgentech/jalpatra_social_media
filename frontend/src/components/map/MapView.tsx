import React, { useCallback, useEffect } from 'react';
import { MapContainer, TileLayer, useMapEvents, useMap } from 'react-leaflet';
import type { LeafletMouseEvent } from 'leaflet';
import { useLakeStore } from '../../store/useLakeStore';
import type { MapViz } from '../../store/useLakeStore';
import LakeLayer from './LakeLayer';
import SatelliteDataLayer from './SatelliteDataLayer';
import PaintBoundary from './PaintBoundary';

// Component to handle map clicks
function MapClickHandler({ onMapClick }: { onMapClick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(e: LeafletMouseEvent) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

// Flies map to lake location when selectedLake changes
function MapFlyTo({ centroid, bbox }: { centroid: [number, number]; bbox: [number, number, number, number] }) {
  const map = useMap();
  useEffect(() => {
    // Fit to bbox for best zoom level, or fallback to centroid
    try {
      map.fitBounds(
        [[bbox[0], bbox[1]], [bbox[2], bbox[3]]],
        { animate: true, duration: 1.0, padding: [40, 40] }
      );
    } catch {
      map.flyTo(centroid, 14, { animate: true, duration: 1.0 });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centroid[0], centroid[1]]);
  return null;
}

// Legend component
function MapLegend({ colorParam }: { colorParam: string }) {
  const turbidityLegend = [
    { color: '#22c55e', label: '≤15 NTU (Clear)' },
    { color: '#84cc16', label: '15–25 NTU' },
    { color: '#f59e0b', label: '25–35 NTU' },
    { color: '#f97316', label: '35–42 NTU' },
    { color: '#ef4444', label: '>42 NTU (High)' },
  ];

  const ndwiLegend = [
    { color: '#0ea5e9', label: '≥0.4 (Healthy)' },
    { color: '#38bdf8', label: '0.3–0.4' },
    { color: '#7dd3fc', label: '0.2–0.3' },
    { color: '#fbbf24', label: '0.1–0.2' },
    { color: '#ef4444', label: '<0.1 (Stressed)' },
  ];

  const legend = colorParam === 'ndwi' ? ndwiLegend : turbidityLegend;
  const title = colorParam === 'ndwi' ? 'NDWI' : 'Turbidity';

  return (
    <div className="absolute bottom-6 left-3 z-[1000] bg-slate-900/90 backdrop-blur rounded-lg p-3 border border-slate-700 text-xs">
      <p className="font-semibold text-slate-300 mb-2">{title}</p>
      {legend.map((item) => (
        <div key={item.label} className="flex items-center gap-2 mb-1">
          <span
            className="w-3 h-3 rounded-full flex-shrink-0"
            style={{ backgroundColor: item.color }}
          />
          <span className="text-slate-400">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

interface MapViewProps {
  onMapClick?: (lat: number, lon: number) => void;
  onPaintConfirm?: (geojson: object) => void;
  paintModeActive?: boolean;         // controlled from outside (BoundaryScreen)
  onPaintModeChange?: (v: boolean) => void;
  initialPaintGeojson?: object | null; // pre-fill paint grid with existing boundary
}


const VIZ_LABELS: Record<MapViz, string> = {
  truecolor: 'True Color',
  ndwi: 'NDWI',
  turbidity: 'Turbidity',
  ndvi: 'Vegetation',
  weed: 'Weeds',
  esri: 'Basemap',
};

const ALL_VIZ_MODES: MapViz[] = ['truecolor', 'ndwi', 'turbidity', 'ndvi', 'weed', 'esri'];

const MapView: React.FC<MapViewProps> = ({ onMapClick, onPaintConfirm, paintModeActive, onPaintModeChange, initialPaintGeojson }) => {
  const {
    selectedLake, colorParam, satellitePoints, tileLayers,
    activeViz, setActiveViz, eagerTiles, setEagerTiles, tilesLoading, setTilesLoading,
  } = useLakeStore();
  // paintModeActive is the source of truth when provided (controlled by BoundaryScreen)
  const paintMode = paintModeActive ?? false;
  const setPaintMode = (v: boolean) => {
    onPaintModeChange?.(v);
  };

  // Default to Bengaluru (Ulsoor Lake area) when no lake is selected
  const center: [number, number] = selectedLake
    ? selectedLake.centroid
    : [12.9716, 77.5946];
  const zoom = selectedLake ? 14 : 12;

  const handleMapClick = useCallback(
    (lat: number, lon: number) => {
      onMapClick?.(lat, lon);
    },
    [onMapClick]
  );

  // Clear stale tiles only when the lake actually changes (not on first mount)
  const lakeCentroidKey = selectedLake ? selectedLake.centroid.join(',') : '';
  const prevCentroidRef = React.useRef<string>('');
  useEffect(() => {
    if (prevCentroidRef.current && prevCentroidRef.current !== lakeCentroidKey) {
      setEagerTiles({});
      setActiveViz('esri');
      setTilesLoading(false);
    }
    prevCentroidRef.current = lakeCentroidKey;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lakeCentroidKey]);

  // Track truecolor tile availability (for date chip) without auto-switching
  const truecolorTile = eagerTiles['truecolor'] ?? tileLayers?.['truecolor'] ?? null;
  void truecolorTile; // used only via allTiles/s2Date below

  // Merge eagerly fetched tiles with those from the analyze response
  const allTiles = { ...eagerTiles, ...(tileLayers ?? {}) };
  const s2TileUrl = allTiles[activeViz]?.tile_url ?? null;
  const s2Date = allTiles[activeViz]?.date ?? allTiles['truecolor']?.date ?? null;
  const hasTiles = Object.keys(allTiles).length > 0;
  const availableVizModes = hasTiles ? ALL_VIZ_MODES : (['esri'] as MapViz[]);

  const handlePaintConfirm = useCallback((geojson: object) => {
    setPaintMode(false);
    onPaintConfirm?.(geojson);
  }, [onPaintConfirm]);

  return (
    <div className="relative h-full w-full rounded-xl overflow-hidden">
      <MapContainer
        center={center}
        zoom={zoom}
        className="h-full w-full"
        zoomControl={true}
      >
        {/* Base layer: ESRI imagery (always) or Sentinel-2 true color (when available) */}
        {activeViz === 'esri' || !s2TileUrl ? (
          <TileLayer
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution='Tiles &copy; Esri'
            maxZoom={19}
          />
        ) : (
          <TileLayer
            key={`${activeViz}-${s2TileUrl}`}
            url={s2TileUrl}
            attribution='Sentinel-2 &copy; ESA / Copernicus via Google Earth Engine'
            opacity={1}
            maxZoom={19}
          />
        )}
        {/* Admin boundaries overlay — state/country borders + place names, no roads */}
        {activeViz !== 'ndwi' && activeViz !== 'turbidity' && activeViz !== 'ndvi' && activeViz !== 'weed' && (
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            subdomains="abcd"
            maxZoom={19}
            pane="shadowPane"
          />
        )}
        {!paintMode && <MapClickHandler onMapClick={handleMapClick} />}
        {selectedLake && <MapFlyTo centroid={selectedLake.centroid} bbox={selectedLake.bbox} />}
        <LakeLayer />
        <SatelliteDataLayer />
        {paintMode && (
          <PaintBoundary
            onConfirm={handlePaintConfirm}
            onCancel={() => setPaintMode(false)}
            initialGeojson={initialPaintGeojson}
          />
        )}
      </MapContainer>

      {/* Map layer toggle — top left */}
      {!paintMode && (
        <div className="absolute top-3 left-3 z-[1000] flex flex-col gap-1">
          {availableVizModes.map((viz) => (
            <button
              key={viz}
              onClick={() => setActiveViz(viz)}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-all font-medium ${
                activeViz === viz
                  ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                  : 'bg-slate-900/80 border-slate-600 text-slate-300 hover:border-emerald-400 hover:text-white'
              }`}
            >
              {VIZ_LABELS[viz]}
            </button>
          ))}
        </div>
      )}



      {/* Sentinel-2 capture date — top right */}
      {!paintMode && (
        <div className="absolute top-3 right-3 z-[1000] flex items-center gap-1.5 bg-slate-900/90 backdrop-blur border border-slate-600 rounded-full px-3 py-1.5 text-xs shadow-lg pointer-events-none">
          {tilesLoading ? (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
              <span className="text-sky-400">Fetching latest S2...</span>
            </>
          ) : s2Date ? (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-slate-400">Sentinel-2</span>
              <span className="font-semibold text-white">{s2Date}</span>
            </>
          ) : (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
              <span className="text-slate-500">Basemap</span>
            </>
          )}
        </div>
      )}

      {satellitePoints.length > 0 && !paintMode && (
        <div className="absolute bottom-6 left-3 z-[1000] bg-slate-900/90 backdrop-blur rounded-lg px-3 py-1.5 border border-slate-700">
          <span className="text-xs text-slate-300">
            <span className="text-sky-400 font-semibold">{satellitePoints.length}</span> satellite points
          </span>
        </div>
      )}

      {!paintMode && <MapLegend colorParam={colorParam} />}
    </div>
  );
};

export default MapView;
