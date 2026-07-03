import React, { useEffect } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Polygon, useMapEvents, useMap } from "react-leaflet";import "leaflet/dist/leaflet.css";

// Fix default marker icons in Leaflet + webpack
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const PinIcon = new L.DivIcon({
  className: "",
  html: `<div style="position:relative;width:24px;height:24px;">
    <div style="position:absolute;inset:0;background:#C85A3C;border:2px solid #F7F5F0;border-radius:9999px;box-shadow:0 0 0 2px #1C3326;"></div>
  </div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function ClickHandler({ mode, onMapClick }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng, mode);
    },
  });
  return null;
}

function Recenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo([center.lat, center.lng], 13, { duration: 0.8 });
  }, [center, map]);
  return null;
}

export default function LakeMap({ center, marker, polygon, mode, onMapClick, sentinelTileUrl }) {
  return (
    <MapContainer
      data-testid="lake-map"
      center={[center?.lat || 22.5, center?.lng || 79.0]}
      zoom={center ? 13 : 5}
      scrollWheelZoom
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; OpenStreetMap contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {sentinelTileUrl && (
        <TileLayer
          key={sentinelTileUrl}
          attribution='Sentinel-2 · Copernicus'
          url={sentinelTileUrl}
          opacity={0.75}
        />
      )}
      <Recenter center={center} />
      <ClickHandler mode={mode} onMapClick={onMapClick} />
      {marker && <Marker position={[marker.lat, marker.lng]} icon={PinIcon} />}
      {polygon && polygon.length >= 3 && (
        <Polygon
          pathOptions={{ color: "#C85A3C", fillColor: "#E8A365", fillOpacity: 0.35, weight: 2 }}
          positions={polygon.map(p => [p.lat, p.lng])}
        />
      )}
      {polygon && polygon.length > 0 && polygon.length < 3 && polygon.map((p, i) => (
        <Marker key={i} position={[p.lat, p.lng]} icon={PinIcon} />
      ))}
    </MapContainer>
  );
}
