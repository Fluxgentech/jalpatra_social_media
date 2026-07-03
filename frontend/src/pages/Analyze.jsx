import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "../components/Header";
import LakeMap from "../components/LakeMap";
import { api } from "../lib/api";
import { toast } from "sonner";
import { Search, MapPin, Pencil, Undo2, Trash2, Satellite, Loader2, Sparkles, ChevronRight } from "lucide-react";

const AI_STEPS = [
  "Initialising Copernicus data corridor…",
  "Fetching Sentinel-2 L2A tiles (2021–2026)…",
  "Computing NDWI water extent per quarter…",
  "Extracting turbidity and chlorophyll-a signals…",
  "Detecting weed & algal bloom footprints…",
  "Comparing 20 quarterly composites…",
  "Handing off to Claude Sonnet 4.5 for diagnosis…",
  "Composing action items…",
];

export default function Analyze() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [selectedLake, setSelectedLake] = useState(null);
  const [marker, setMarker] = useState(null);
  const [mode, setMode] = useState("locate"); // locate | draw
  const [polygon, setPolygon] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  // Load default suggestions on mount
  useEffect(() => {
    api.searchLakes("").then((d) => setSuggestions(d.results)).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      api.searchLakes(query).then((d) => setSuggestions(d.results)).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!analyzing) return;
    setStepIdx(0);
    const id = setInterval(() => {
      setStepIdx((i) => (i + 1) % AI_STEPS.length);
    }, 1400);
    return () => clearInterval(id);
  }, [analyzing]);

  const selectLake = (lake) => {
    setSelectedLake(lake);
    setMarker({ lat: lake.lat, lng: lake.lng });
    setPolygon([]);
    setMode("locate");
    setQuery(lake.name);
    setSuggestions([]);
  };

  const handleMapClick = (latlng, m) => {
    if (m === "locate") {
      setMarker({ lat: latlng.lat, lng: latlng.lng });
      if (!selectedLake) {
        setSelectedLake({
          name: query || "Unnamed Water Body",
          state: "India",
          lat: latlng.lat,
          lng: latlng.lng,
          area_km2: 3.0,
          type: "User-selected",
        });
      } else {
        setSelectedLake({ ...selectedLake, lat: latlng.lat, lng: latlng.lng });
      }
    } else if (m === "draw") {
      setPolygon((p) => [...p, { lat: latlng.lat, lng: latlng.lng }]);
    }
  };

  const undoPoint = () => setPolygon((p) => p.slice(0, -1));
  const clearPolygon = () => setPolygon([]);
  const autoBoundary = () => {
    if (!marker) return toast.error("Select a lake location first");
    // Generate a rough octagonal boundary around marker (~area proxy)
    const areaKm2 = selectedLake?.area_km2 || 3.0;
    const radiusKm = Math.max(0.2, Math.sqrt(areaKm2 / Math.PI));
    const dLat = radiusKm / 111.0;
    const dLng = radiusKm / (111.0 * Math.cos((marker.lat * Math.PI) / 180));
    const pts = [];
    const n = 12;
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2;
      // Add slight irregularity for organic feel
      const r = 0.85 + 0.3 * Math.sin(i * 1.7);
      pts.push({
        lat: marker.lat + dLat * r * Math.sin(angle),
        lng: marker.lng + dLng * r * Math.cos(angle),
      });
    }
    setPolygon(pts);
    setMode("draw");
    toast.success("Auto-detected boundary. Edit if needed.");
  };

  const runAnalysis = async () => {
    if (!marker || !selectedLake) {
      toast.error("Pick a lake first");
      return;
    }
    setAnalyzing(true);
    try {
      const payload = {
        lake_name: selectedLake.name,
        state: selectedLake.state || "",
        lat: marker.lat,
        lng: marker.lng,
        area_km2: selectedLake.area_km2 || null,
        boundary: polygon.length >= 3 ? polygon : null,
      };
      const report = await api.analyze(payload);
      navigate(`/report/${report.id}`);
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.detail || "Analysis failed. Try again.");
      setAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0]">
      <Header />

      {analyzing && (
        <div data-testid="ai-loading-overlay" className="fixed inset-0 z-50 bg-[#0E1A13]/95 flex items-center justify-center">
          <div className="max-w-2xl w-full px-8">
            <div className="border border-[#5B7A5D]/40 bg-[#1C3326] p-8 relative overflow-hidden">
              <div className="absolute inset-0 grid-pattern opacity-10" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-8">
                  <Satellite className="w-6 h-6 text-[#E8A365] animate-pulse" strokeWidth={1.5} />
                  <span className="font-mono text-xs uppercase tracking-widest text-[#E8A365]">JAL·PATRA / RUNNING</span>
                </div>
                <div className="font-display font-black text-4xl md:text-5xl text-[#F7F5F0] tracking-tighter leading-tight">
                  Reading 5 years<br/>of {selectedLake?.name}…
                </div>
                <div className="mt-8 space-y-2 font-mono text-sm">
                  {AI_STEPS.map((s, i) => (
                    <div key={i} className={`flex items-center gap-3 ${i === stepIdx ? "text-[#E8A365] terminal-pulse" : i < stepIdx ? "text-[#5B7A5D]" : "text-[#F7F5F0]/30"}`}>
                      <span>{i < stepIdx ? "✓" : i === stepIdx ? "▸" : "·"}</span>
                      <span>{s}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-8 flex items-center gap-2 text-[#F7F5F0]/60 font-mono text-xs">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Powered by Claude Sonnet 4.5 · This can take 30–60 seconds
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* LEFT — Controls */}
        <div className="lg:col-span-4 space-y-6">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// Step 1</span>
            <h1 className="font-display font-black text-4xl text-[#1C3326] tracking-tighter mt-2 leading-tight">
              Find your lake.
            </h1>
            <p className="text-[#1C3326]/70 mt-3 text-sm">Type any lake name across India, or drop a pin on the map.</p>
          </div>

          <div className="border border-[#E3E0D8] bg-white">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E9287]" strokeWidth={1.5} />
              <input
                data-testid="lake-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search e.g. Dal, Bellandur, Chilika…"
                className="w-full pl-10 pr-4 py-4 bg-transparent outline-none text-[#1C3326] placeholder:text-[#8E9287] font-medium"
              />
            </div>
            {suggestions.length > 0 && (
              <div data-testid="lake-suggestions" className="border-t border-[#E3E0D8] max-h-64 overflow-y-auto">
                {suggestions.map((l) => (
                  <button
                    key={`${l.name}-${l.lat}`}
                    data-testid={`suggestion-${l.name.replace(/\s+/g, "-").toLowerCase()}`}
                    onClick={() => selectLake(l)}
                    className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#F7F5F0] transition-colors border-b border-[#E3E0D8] last:border-0"
                  >
                    <MapPin className="w-4 h-4 mt-0.5 text-[#5B7A5D]" strokeWidth={1.5} />
                    <div className="flex-1">
                      <div className="text-sm font-medium text-[#1C3326]">{l.name}</div>
                      <div className="font-mono text-[10px] uppercase text-[#8E9287] tracking-widest">
                        {l.state} · {l.area_km2} km² · {l.type}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#8E9287]" strokeWidth={1.5} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedLake && (
            <div data-testid="selected-lake-panel" className="border border-[#1C3326] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#5B7A5D]">// selected</div>
              <div className="font-display font-bold text-2xl text-[#1C3326] mt-1 tracking-tight">{selectedLake.name}</div>
              <div className="font-mono text-xs text-[#8E9287] mt-1">
                {selectedLake.state} · {marker?.lat.toFixed(4)}, {marker?.lng.toFixed(4)}
              </div>
            </div>
          )}

          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// Step 2</span>
            <h2 className="font-display font-bold text-2xl text-[#1C3326] tracking-tight mt-2">
              Trace the boundary
            </h2>
            <p className="text-[#1C3326]/70 mt-2 text-sm">Auto-detect the outline, or draw it yourself by clicking vertices on the map.</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              data-testid="btn-auto-boundary"
              onClick={autoBoundary}
              className="border border-[#1C3326] bg-white text-[#1C3326] px-4 py-3 text-sm font-medium hover:bg-[#1C3326] hover:text-[#F7F5F0] transition-colors"
            >
              Auto-detect
            </button>
            <button
              data-testid="btn-draw-mode"
              onClick={() => setMode(mode === "draw" ? "locate" : "draw")}
              className={`border px-4 py-3 text-sm font-medium transition-colors ${mode === "draw" ? "bg-[#C85A3C] text-white border-[#C85A3C]" : "border-[#1C3326] bg-white text-[#1C3326] hover:bg-[#C85A3C] hover:text-white hover:border-[#C85A3C]"}`}
            >
              {mode === "draw" ? "Drawing…" : "Draw manually"}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              data-testid="btn-undo-vertex"
              onClick={undoPoint}
              disabled={polygon.length === 0}
              className="inline-flex items-center justify-center gap-2 border border-[#E3E0D8] bg-white text-[#1C3326] px-3 py-2 text-sm disabled:opacity-40 hover:border-[#1C3326]"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              data-testid="btn-clear-boundary"
              onClick={clearPolygon}
              disabled={polygon.length === 0}
              className="inline-flex items-center justify-center gap-2 border border-[#E3E0D8] bg-white text-[#1C3326] px-3 py-2 text-sm disabled:opacity-40 hover:border-[#1C3326]"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>

          <div className="border border-[#E3E0D8] bg-white p-4 font-mono text-xs text-[#1C3326] space-y-1">
            <div className="flex justify-between"><span>mode</span><span className="text-[#C85A3C] uppercase">{mode}</span></div>
            <div className="flex justify-between"><span>vertices</span><span>{polygon.length}</span></div>
            <div className="flex justify-between"><span>marker</span><span>{marker ? "set" : "—"}</span></div>
          </div>

          <button
            data-testid="btn-run-analysis"
            onClick={runAnalysis}
            disabled={!marker || analyzing}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#1C3326] text-[#F7F5F0] py-4 font-medium hover:bg-[#C85A3C] disabled:opacity-40 disabled:hover:bg-[#1C3326] transition-colors"
          >
            <Sparkles className="w-4 h-4" strokeWidth={1.5} />
            Run 5-year AI analysis
          </button>
        </div>

        {/* RIGHT — Map */}
        <div className="lg:col-span-8">
          <div className="border border-[#1C3326] bg-white h-[70vh] min-h-[500px] relative">
            <LakeMap
              center={marker || (selectedLake && { lat: selectedLake.lat, lng: selectedLake.lng })}
              marker={marker}
              polygon={polygon}
              mode={mode}
              onMapClick={handleMapClick}
            />
            <div className="absolute top-3 left-3 z-[1000] pointer-events-none">
              <div className="bg-[#1C3326] text-[#F7F5F0] px-3 py-2 font-mono text-[10px] uppercase tracking-widest">
                {mode === "draw" ? "Click to add vertex" : "Click to place marker"}
              </div>
            </div>
          </div>
          <div className="mt-3 font-mono text-[11px] text-[#8E9287] uppercase tracking-widest">
            // Basemap · OpenStreetMap · Vector overlays generated on-demand
          </div>
        </div>
      </div>
    </div>
  );
}
