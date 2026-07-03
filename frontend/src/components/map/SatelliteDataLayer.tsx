import React from 'react';
import { CircleMarker, Tooltip, useMap } from 'react-leaflet';
import { useLakeStore } from '../../store/useLakeStore';
import type { SatellitePoint } from '../../types';

/**
 * Colour by NDWI (green = high/healthy, red = low/degraded).
 * The raw index range is roughly −1 to +1; open water is typically 0.1–0.6.
 */
function getNdwiColor(value: number): string {
  if (value >= 0.4) return '#0ea5e9'; // vivid sky-blue — very healthy
  if (value >= 0.3) return '#38bdf8'; // sky blue — healthy
  if (value >= 0.2) return '#7dd3fc'; // light blue — moderate
  if (value >= 0.1) return '#fbbf24'; // amber — stressed
  return '#ef4444';                   // red — degraded / non-water
}

function getTurbidityColor(value: number): string {
  if (value <= 0.04) return '#22c55e';
  if (value <= 0.06) return '#84cc16';
  if (value <= 0.08) return '#f59e0b';
  if (value <= 0.10) return '#f97316';
  return '#ef4444';
}

function getBgaColor(value: number): string {
  if (value <= 0.06) return '#22c55e';
  if (value <= 0.10) return '#f59e0b';
  if (value <= 0.15) return '#f97316';
  return '#ef4444';
}

function getTssColor(value: number): string {
  if (value <= 0.04) return '#22c55e';
  if (value <= 0.06) return '#f59e0b';
  if (value <= 0.09) return '#f97316';
  return '#ef4444';
}

function getColor(point: SatellitePoint, param: string): string {
  switch (param) {
    case 'ndwi_mean':      return getNdwiColor(point.ndwi_mean);
    case 'bga_mean':       return getBgaColor(point.bga_mean);
    case 'tss_mean':       return getTssColor(point.tss_mean);
    case 'chl_mean':       return getNdwiColor(point.chl_mean);
    case 'turbidity_mean': return getTurbidityColor(point.turbidity_mean);
    default:               return getNdwiColor(point.ndwi_mean);
  }
}

const SatelliteDataLayer: React.FC = () => {
  const { satellitePoints, colorParam } = useLakeStore();
  const map = useMap();
  const [zoom, setZoom] = React.useState(map.getZoom());

  React.useEffect(() => {
    const onZoom = () => setZoom(map.getZoom());
    map.on('zoom', onZoom);
    return () => { map.off('zoom', onZoom); };
  }, [map]);

  if (satellitePoints.length === 0) return null;

  // Scale radius with zoom so dots look like a grid at any zoom level
  // At z=12: ~4px, z=14: ~7px, z=16: ~12px
  const radius = Math.max(3, Math.min(14, (zoom - 10) * 2.5));

  return (
    <>
      {satellitePoints.map((point, i) => {
        const color = getColor(point, colorParam);
        return (
          <CircleMarker
            key={i}
            center={[point.latitude, point.longitude]}
            radius={radius}
            pathOptions={{
              fillColor: color,
              fillOpacity: 0.75,
              color: '#000',
              weight: 0.3,
              opacity: 0.4,
            }}
          >
            <Tooltip>
              <div className="text-xs space-y-1">
                <p className="font-semibold">Satellite Data Point</p>
                <p>NDWI: <span className="font-medium">{point.ndwi_mean.toFixed(3)}</span></p>
                <p>Turbidity: <span className="font-medium">{point.turbidity_mean.toFixed(4)}</span></p>
                <p>BGA: <span className="font-medium">{point.bga_mean.toFixed(4)}</span></p>
                <p>TSS: <span className="font-medium">{point.tss_mean.toFixed(4)}</span></p>
                <p className="text-slate-500 text-xs">
                  {point.latitude.toFixed(4)}°N, {point.longitude.toFixed(4)}°E
                </p>
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </>
  );
};

export default SatelliteDataLayer;
