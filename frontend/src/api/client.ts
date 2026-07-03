import axios from 'axios';

/**
 * Single axios instance pointing at the FastAPI backend (localhost:8000).
 * The Vite dev server proxies /api → http://localhost:8000.
 */
export const apiClient = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  // GEE processing can take 30–60 s
  timeout: 120_000,
});

export interface AnalyzeParams {
  geojson: object;
  lake_name: string;
  start_date?: string;
  end_date?: string;
}

export async function analyzeLake(params: AnalyzeParams) {
  const res = await apiClient.post('/analyze', params);
  return res.data;
}
