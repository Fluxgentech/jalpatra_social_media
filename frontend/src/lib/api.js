import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const client = axios.create({ baseURL: API, timeout: 120000 });

export const api = {
  searchLakes: (q) => client.get("/lakes/search", { params: { q, limit: 15 } }).then(r => r.data),
  analyze: (payload) => client.post("/analyze", payload).then(r => r.data),
  getReport: (id) => client.get(`/report/${id}`).then(r => r.data),
  recentReports: () => client.get("/reports/recent").then(r => r.data),
};
