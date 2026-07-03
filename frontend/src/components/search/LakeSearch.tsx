import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useLakeStore } from '../../store/useLakeStore';
import { useNominatim } from '../../hooks/useNominatim';
import { apiClient } from '../../api/client';
import type { NominatimResult, SelectedLake } from '../../types';

function parseNominatimResult(r: NominatimResult): SelectedLake {
  const bbox = r.boundingbox.map(Number);
  return {
    name: r.display_name.split(',')[0].trim(),
    displayName: r.display_name,
    bbox: [bbox[0], bbox[2], bbox[1], bbox[3]],
    centroid: [parseFloat(r.lat), parseFloat(r.lon)],
    osmId: String(r.osm_id),
    osmType: r.osm_type,
    geojson: null,
  };
}

function bboxGeojson(lake: SelectedLake): object {
  const [minLat, minLon, maxLat, maxLon] = lake.bbox;
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: {
      type: 'Polygon',
      coordinates: [[[minLon, minLat], [maxLon, minLat], [maxLon, maxLat], [minLon, maxLat], [minLon, minLat]]],
    }}],
  };
}

const LakeSearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const { results, loading, search, clear } = useNominatim();
  const { navigateLake, demoMode, setDemoMode, setEagerTiles, setActiveViz, setTilesLoading } = useLakeStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (val.length >= 3) {
        search(val);
        setOpen(true);
      } else {
        clear();
        setOpen(false);
      }
    }, 400);
  }, [search, clear]);

  const handleSelect = useCallback((result: NominatimResult) => {
    const lake = parseNominatimResult(result);
    if (demoMode) setDemoMode(false);
    // Reset tiles so stale imagery from previous lake doesn't linger
    setEagerTiles({});
    setActiveViz('esri');
    navigateLake(lake);  // fly to location only — analysis starts after user clicks/draws
    setQuery(lake.name);
    setOpen(false);
    clear();

    // Prefetch latest Sentinel-2 truecolor immediately — don't wait for boundary confirmation
    setTilesLoading(true);
    const geojson = lake.geojson ?? bboxGeojson(lake);
    apiClient.post('/tile-url', { geojson, viz: 'truecolor' })
      .then((r) => {
        const v = (r as any).data;
        if (v?.tile_url) {
          setEagerTiles({ truecolor: { tile_url: v.tile_url, date: v.date } });
          setActiveViz('truecolor');
        }
      })
      .catch(() => {/* silently fall back to ESRI */})
      .finally(() => setTilesLoading(false));
  }, [demoMode, setDemoMode, navigateLake, clear, setEagerTiles, setActiveViz, setTilesLoading]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        !inputRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative">
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">&#128269;</span>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleChange}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={demoMode ? 'Powai Lake (Demo)' : 'Search lake or reservoir...'}
          disabled={false}
          className="w-64 bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-lg pl-8 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed placeholder:text-slate-500"
        />
        {loading && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs animate-spin">
            &#8635;
          </span>
        )}
      </div>

      {open && results.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute top-full mt-1 w-80 bg-slate-800 border border-slate-600 rounded-xl shadow-2xl z-[2000] overflow-hidden"
        >
          {results.map((result) => (
            <button
              key={result.place_id}
              onClick={() => handleSelect(result)}
              className="w-full text-left px-4 py-3 hover:bg-slate-700 transition-colors border-b border-slate-700 last:border-0"
            >
              <p className="text-sm text-slate-200 font-medium truncate">
                {result.display_name.split(',')[0]}
              </p>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {result.display_name.split(',').slice(1, 3).join(',')}
              </p>
              <span className="text-xs text-sky-400 bg-sky-500/10 px-1.5 py-0.5 rounded mt-1 inline-block">
                {result.type || 'water body'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LakeSearch;
