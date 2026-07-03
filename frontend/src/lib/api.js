import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const client = axios.create({ baseURL: API, timeout: 180000 });

export const api = {
  health: () => client.get("/health").then(r => r.data),
  validatePoint: (lat, lon) => client.post("/validate-point", { lat, lon }).then(r => r.data),
  extractBoundary: (lat, lon, buffer_percent = 20) =>
    client.post("/extract-boundary", { lat, lon, buffer_percent }).then(r => r.data),
  analyze: (geojson, lake_name) =>
    client.post("/analyze", { geojson, lake_name }).then(r => r.data),
  terrain: (geojson, grid_size = 32) =>
    client.post("/terrain", { geojson, grid_size }).then(r => r.data),
  waterHistory: (geojson, years = 5, base_volume_mcm = null, elevation_grid = null, x_coords = null, y_coords = null, hypsometric_curve = null) =>
    client.post("/water-history", { geojson, years, base_volume_mcm, elevation_grid, x_coords, y_coords, hypsometric_curve }).then(r => r.data),
  tileUrl: (geojson, viz = "truecolor") =>
    client.post("/tile-url", { geojson, viz }).then(r => r.data),
  saveReport: (payload) => client.post("/reports", payload).then(r => r.data),
  getReport: (id) => client.get(`/reports/${id}`).then(r => r.data),
  listReports: () => client.get("/reports").then(r => r.data),
};
