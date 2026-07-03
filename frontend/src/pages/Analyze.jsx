import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "../components/Header";
import LakeMap from "../components/LakeMap";
import { api } from "../lib/api";
import { toast } from "sonner";
import { MapPin, Satellite, Loader2, Sparkles, CheckCircle2, XCircle, Search } from "lucide-react";

const AI_STEPS = [
  "Validating water point (NDWI + JRC occurrence)…",
  "Extracting boundary from Sentinel-2 NDWI…",
  "Fetching 24 months of Sentinel-2 composites…",
  "Computing NDWI / BGA / Chlorophyll / Turbidity / TSS…",
  "Building GLOBathy hypsometric curve…",
  "Inverting water history via ICESat-2 elevations…",
  "Sending metrics to Claude Sonnet 4.5…",
  "Composing intervention roadmap…",
];

export default function Analyze() {
  const navigate = useNavigate();
  const [lakeName, setLakeName] = useState("");
  const [point, setPoint] = useState(null);
  const [validation, setValidation] = useState(null);
  const [boundary, setBoundary] = useState(null); // GeoJSON
  const [polygonCoords, setPolygonCoords] = useState([]); // for LakeMap render
  const [phase, setPhase] = useState("idle"); // idle | validating | boundary_ready | analyzing
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (phase !== "analyzing") return;
    setStepIdx(0);
    const id = setInterval(() => setStepIdx(i => (i + 1) % AI_STEPS.length), 1600);
    return () => clearInterval(id);
  }, [phase]);

  const handleMapClick = async (latlng) => {
    if (phase === "analyzing") return;
    setPoint({ lat: latlng.lat, lng: latlng.lng });
    setBoundary(null);
    setPolygonCoords([]);
    setValidation(null);
    setPhase("validating");
    try {
      const v = await api.validatePoint(latlng.lat, latlng.lng);
      setValidation(v);
      if (!lakeName) setLakeName(v.suggested_name || "Unnamed Water Body");
      if (!v.is_water) {
        toast.warning("This point doesn't look like water. Click closer to a lake.");
        setPhase("idle");
        return;
      }
      toast.success(`Water detected · JRC ${v.jrc_occurrence?.toFixed(0)}%`);
      // Auto-extract boundary
      const b = await api.extractBoundary(latlng.lat, latlng.lng, 20);
      setBoundary(b);
      // Extract first polygon coordinates for map render
      const feat = b?.geojson?.features?.[0];
      if (feat?.geometry?.coordinates?.[0]) {
        const coords = feat.geometry.coordinates[0].map(([lng, lat]) => ({ lat, lng }));
        setPolygonCoords(coords);
      }
      setPhase("boundary_ready");
      toast.success(`Boundary extracted · ${(b?.area_km2 || 0).toFixed(3)} km²`);
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.detail || "Failed. Try another point.");
      setPhase("idle");
    }
  };

  const runAnalysis = async () => {
    if (!boundary) return;
    setPhase("analyzing");
    try {
      const result = await api.analyze(boundary.geojson, lakeName || "Unnamed Lake");
      // Save to sessionStorage and route to report
      const reportId = `${Date.now()}`;
      sessionStorage.setItem(`report:${reportId}`, JSON.stringify({
        lake_name: lakeName,
        point,
        boundary,
        validation,
        result,
        created_at: new Date().toISOString(),
      }));
      navigate(`/report/${reportId}`);
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.detail || "Analysis failed");
      setPhase("boundary_ready");
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0]">
      <Header />

      {phase === "analyzing" && (
        <div data-testid="ai-loading-overlay" className="fixed inset-0 z-50 bg-[#0E1A13]/95 flex items-center justify-center">
          <div className="max-w-2xl w-full px-8">
            <div className="border border-[#5B7A5D]/40 bg-[#1C3326] p-8 relative overflow-hidden">
              <div className="absolute inset-0 grid-pattern opacity-10" />
              <div className="relative">
                <div className="flex items-center gap-3 mb-8">
                  <Satellite className="w-6 h-6 text-[#E8A365] animate-pulse" strokeWidth={1.5} />
                  <span className="font-mono text-xs uppercase tracking-widest text-[#E8A365]">GEE PIPELINE / RUNNING</span>
                </div>
                <div className="font-display font-black text-4xl md:text-5xl text-[#F7F5F0] tracking-tighter leading-tight">
                  Analysing {lakeName}…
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
                  Real Sentinel-2 + JRC + GLOBathy · Can take 60–120 seconds
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-6">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// Step 1</span>
            <h1 className="font-display font-black text-4xl text-[#1C3326] tracking-tighter mt-2 leading-tight">
              Click a lake.
            </h1>
            <p className="text-[#1C3326]/70 mt-3 text-sm">
              Drop a pin anywhere on India's map. We validate the water body with Sentinel-2 NDWI and JRC occurrence, then auto-extract its boundary.
            </p>
          </div>

          <div className="border border-[#E3E0D8] bg-white p-4">
            <label className="font-mono text-[10px] uppercase tracking-widest text-[#8E9287]">Lake name (optional)</label>
            <div className="mt-2 flex items-center gap-2 border border-[#E3E0D8] px-3">
              <Search className="w-4 h-4 text-[#8E9287]" strokeWidth={1.5} />
              <input
                data-testid="lake-name-input"
                value={lakeName}
                onChange={(e) => setLakeName(e.target.value)}
                placeholder="e.g. Powai Lake"
                className="flex-1 py-3 bg-transparent outline-none text-[#1C3326]"
              />
            </div>
          </div>

          {phase === "validating" && (
            <div className="border border-[#E3E0D8] bg-white p-4 flex items-center gap-3 font-mono text-sm text-[#5B7A5D]">
              <Loader2 className="w-4 h-4 animate-spin" />
              Validating water & extracting boundary…
            </div>
          )}

          {validation && (
            <div data-testid="validation-panel" className={`border p-5 bg-white ${validation.is_water ? "border-[#5B7A5D]" : "border-[#C85A3C]"}`}>
              <div className="flex items-center gap-2">
                {validation.is_water ? <CheckCircle2 className="w-5 h-5 text-[#5B7A5D]" /> : <XCircle className="w-5 h-5 text-[#C85A3C]" />}
                <span className="font-display font-bold text-[#1C3326]">{validation.is_water ? "Water body detected" : "Not water"}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs text-[#1C3326]">
                <div>NDWI · <span className="text-[#5B7A5D]">{validation.ndwi_value?.toFixed(3)}</span></div>
                <div>JRC · <span className="text-[#5B7A5D]">{validation.jrc_occurrence?.toFixed(0)}%</span></div>
                <div className="col-span-2">TYPE · <span className="text-[#5B7A5D]">{validation.water_type}</span></div>
                <div className="col-span-2">NAME · <span className="text-[#5B7A5D]">{validation.suggested_name}</span></div>
              </div>
            </div>
          )}

          {boundary && (
            <div className="border border-[#1C3326] bg-white p-5">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#5B7A5D]">// boundary extracted</div>
              <div className="mt-2 font-mono text-sm text-[#1C3326]">
                <div>area · <span className="text-[#C85A3C]">{boundary.area_km2?.toFixed(3)} km²</span></div>
                <div>source · {boundary.source}</div>
              </div>
            </div>
          )}

          <button
            data-testid="btn-run-analysis"
            onClick={runAnalysis}
            disabled={!boundary || phase === "analyzing"}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#1C3326] text-[#F7F5F0] py-4 font-medium hover:bg-[#C85A3C] disabled:opacity-40 disabled:hover:bg-[#1C3326] transition-colors"
          >
            <Sparkles className="w-4 h-4" strokeWidth={1.5} />
            Run satellite + AI analysis
          </button>

          <div className="border border-[#E3E0D8] bg-white p-4 font-mono text-xs text-[#1C3326] space-y-1">
            <div className="flex justify-between"><span>phase</span><span className="text-[#C85A3C] uppercase">{phase}</span></div>
            <div className="flex justify-between"><span>point</span><span>{point ? `${point.lat.toFixed(3)}, ${point.lng.toFixed(3)}` : "—"}</span></div>
            <div className="flex justify-between"><span>boundary</span><span>{polygonCoords.length} vertices</span></div>
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="border border-[#1C3326] bg-white h-[70vh] min-h-[500px] relative">
            <LakeMap
              center={point}
              marker={point}
              polygon={polygonCoords}
              mode="locate"
              onMapClick={handleMapClick}
            />
            <div className="absolute top-3 left-3 z-[1000] pointer-events-none">
              <div className="bg-[#1C3326] text-[#F7F5F0] px-3 py-2 font-mono text-[10px] uppercase tracking-widest">
                Click any lake · India
              </div>
            </div>
          </div>
          <div className="mt-3 font-mono text-[11px] text-[#8E9287] uppercase tracking-widest">
            // Sentinel-2 + JRC Global Surface Water · Boundary auto-derived
          </div>
        </div>
      </div>
    </div>
  );
}
