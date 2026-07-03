import { useState, useCallback } from 'react';
import axios from 'axios';
import type { NominatimResult } from '../types';

export interface ReverseGeocodeResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  boundingbox: string[];
  type: string;
  osm_id: number;
  osm_type: string;
  address: Record<string, string>;
}

export function useNominatim() {
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (query: string) => {
    if (!query.trim() || query.length < 3) {
      setResults([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await axios.get<NominatimResult[]>(
        'https://nominatim.openstreetmap.org/search',
        {
          params: {
            q: query,
            format: 'json',
            addressdetails: 1,
            limit: 8,
            countrycodes: 'in',
          },
          headers: {
            'Accept-Language': 'en',
          },
        }
      );
      // Filter to water-related results where possible
      const waterTypes = ['lake', 'reservoir', 'water', 'pond', 'lagoon', 'bay', 'river', 'waterway'];
      const filtered = res.data.filter((r) =>
        waterTypes.some((t) => (r.type ?? '').toLowerCase().includes(t))
      );
      setResults(filtered.length > 0 ? filtered : res.data.slice(0, 5));
    } catch {
      setError('Search failed. Please try again.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const reverseGeocode = useCallback(
    async (lat: number, lon: number): Promise<ReverseGeocodeResult | null> => {
      try {
        const res = await axios.get<ReverseGeocodeResult>(
          'https://nominatim.openstreetmap.org/reverse',
          {
            params: { lat, lon, format: 'json' },
            headers: { 'Accept-Language': 'en' },
          }
        );
        return res.data;
      } catch {
        return null;
      }
    },
    []
  );

  const clear = useCallback(() => {
    setResults([]);
    setError(null);
  }, []);

  return { results, loading, error, search, reverseGeocode, clear };
}
