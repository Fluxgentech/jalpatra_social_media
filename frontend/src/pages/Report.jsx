import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { api } from "../lib/api";
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
} from "recharts";
import { Download, Share2, ArrowLeft, MapPin, Loader2, Sparkles, IndianRupee, Waves, Mountain } from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { toast } from "sonner";
import Terrain3D from "../components/Terrain3D";

const STATUS_COLOR = { good: "#5B7A5D", moderate: "#E8A365", poor: "#C85A3C", critical: "#8B2C1A" };

export default function Report() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [terrain, setTerrain] = useState(null);
  const [waterHist, setWaterHist] = useState(null);
  const [loadingExtras, setLoadingExtras] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const pdfRef = useRef(null);

  useEffect(() => {
    api.getReport(id).then(s => {
      setSession(s);
      setLoadingExtras(true);
      (async () => {
        try {
          const t = await api.terrain(s.boundary.geojson, 32);
          setTerrain(t);
          try {
            const wh = await api.waterHistory(
              s.boundary.geojson, 5,
              t?.hypsometric_curve?.[t?.hypsometric_curve?.length - 1]?.volume_mcm || null,
              t?.elevation_grid || null,
              t?.x_coords || null,
              t?.y_coords || null,
              t?.hypsometric_curve || null,
            );
            setWaterHist(wh);
          } catch (e) { console.warn("water-history failed", e); }
        } catch (e) { console.warn("terrain failed", e); }
        setLoadingExtras(false);
      })();
    }).catch(() => toast.error("Report not found. Analyze a lake first."));
  }, [id]);

  const downloadPdf = async () => {
    if (!pdfRef.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(pdfRef.current, { scale: 2, backgroundColor: "#F7F5F0", useCORS: true });
      const imgData = canvas.toDataURL("image/jpeg", 0.92);
      const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const imgH = (canvas.height * pdfW) / canvas.width;
      let heightLeft = imgH, position = 0;
      pdf.addImage(imgData, "JPEG", 0, position, pdfW, imgH);
      heightLeft -= pdfH;
      while (heightLeft > 0) {
        position = heightLeft - imgH;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, position, pdfW, imgH);
        heightLeft -= pdfH;
      }
      pdf.save(`${(session?.lake_name || "lake").replace(/\s+/g, "_")}_report.pdf`);
      toast.success("PDF downloaded");
    } catch (e) {
      console.error(e);
      toast.error("Failed to generate PDF");
    } finally {
      setDownloading(false);
    }
  };

  const shareReport = async () => {
    const url = window.location.href;
    const text = `${session?.lake_name} · Health: ${session?.result?.insights?.health_status?.toUpperCase()} · JAL·PATRA`;
    try {
      if (navigator.share) await navigator.share({ title: session?.lake_name, text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); toast.success("Link copied"); }
    } catch {}
  };

  if (!session) {
    return (
      <div className="min-h-screen bg-[#F7F5F0]">
        <Header />
        <div className="max-w-4xl mx-auto px-6 py-24 text-[#5B7A5D]">
          Report not found. <button className="underline" onClick={() => navigate("/analyze")}>Analyze a lake</button>
        </div>
      </div>
    );
  }

  const { lake_name, point, boundary, result } = session;
  const insights = result?.insights || {};
  const metrics = result?.current_metrics || {};
  const ts = result?.time_series || [];
  const statusColor = STATUS_COLOR[insights.health_status] || "#5B7A5D";

  const chartData = ts.map(p => ({
    date: p.date?.slice(0, 7),
    ndwi: +(p.ndwi_mean || 0).toFixed(3),
    turb: +(p.turbidity_mean || 0).toFixed(3),
    bga: +(p.bga_mean || 0).toFixed(3),
    chl: +(p.chl_mean || 0).toFixed(3),
    tss: +(p.tss_mean || 0).toFixed(3),
    water: +(p.water_fraction || 0).toFixed(3),
  }));

  const hypso = terrain?.hypsometric_curve || [];
  const bathyData = hypso.map(h => ({
    elev: +h.elevation_m.toFixed(1),
    area: +h.area_km2.toFixed(3),
    volume: +h.volume_mcm.toFixed(2),
  }));

  const waterHistData = (waterHist?.monthly_data || waterHist?.monthly || []).map(m => ({
    date: (m.date || "").slice(0, 7),
    area: m.water_area_km2,
    volume: m.volume_mcm,
    elev: m.water_surface_elev_m ?? m.elevation_m,
  }));

  return (
    <div className="min-h-screen bg-[#F7F5F0]">
      <Header />

      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-6 flex items-center justify-between">
        <button data-testid="btn-back" onClick={() => navigate("/analyze")} className="inline-flex items-center gap-2 text-sm text-[#1C3326] hover:text-[#C85A3C]">
          <ArrowLeft className="w-4 h-4" /> Analyze another lake
        </button>
        <div className="flex items-center gap-2">
          <button data-testid="btn-share" onClick={shareReport} className="inline-flex items-center gap-2 border border-[#1C3326] px-4 py-2 text-sm text-[#1C3326] hover:bg-[#1C3326] hover:text-[#F7F5F0]">
            <Share2 className="w-4 h-4" /> Share
          </button>
          <button data-testid="btn-download-pdf" onClick={downloadPdf} disabled={downloading} className="inline-flex items-center gap-2 bg-[#1C3326] text-[#F7F5F0] px-4 py-2 text-sm hover:bg-[#C85A3C] disabled:opacity-60">
            {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} PDF
          </button>
        </div>
      </div>

      <div ref={pdfRef} data-testid="report-canvas" className="max-w-7xl mx-auto px-6 lg:px-10 pb-16 space-y-6">
        {/* HERO */}
        <div className="border border-[#1C3326] bg-white p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#5B7A5D]">
              <MapPin className="w-3.5 h-3.5" /> {point?.lat.toFixed(4)}, {point?.lng.toFixed(4)} · {new Date(session.created_at).toLocaleDateString()} · Boundary {boundary?.area_km2?.toFixed(3)} km²
            </div>
            <h1 data-testid="report-lake-name" className="font-display font-black text-5xl lg:text-6xl text-[#1C3326] tracking-tighter mt-3 leading-none">
              {lake_name}
            </h1>
            <div className="font-mono text-xs uppercase tracking-widest text-[#8E9287] mt-3">
              // Sentinel-2 · {metrics.sample_count} scenes · Latest {metrics.date}
            </div>
            <p className="text-lg text-[#1C3326] leading-relaxed mt-5 max-w-3xl">
              {insights.health}
            </p>
          </div>
          <div className="border border-[#E3E0D8] bg-[#F7F5F0] p-6">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#5B7A5D]">// HEALTH STATUS</div>
            <div data-testid="health-status" className="font-display font-black text-5xl mt-4 tracking-tighter uppercase" style={{ color: statusColor }}>
              {insights.health_status || "moderate"}
            </div>
            <div className="mt-6 space-y-2 font-mono text-xs">
              <Row label="NDWI" val={metrics.ndwi_mean?.toFixed(3)} />
              <Row label="Turbidity" val={metrics.turbidity_mean?.toFixed(3)} />
              <Row label="Chlorophyll" val={metrics.chl_mean?.toFixed(3)} />
              <Row label="Blue-green algae" val={metrics.bga_mean?.toFixed(3)} />
              <Row label="TSS" val={metrics.tss_mean?.toFixed(3)} />
              <Row label="Weed cover" val={metrics.weed_coverage_pct != null ? `${metrics.weed_coverage_pct.toFixed(1)}%` : "—"} />
              <Row label="Water Δ" val={metrics.water_area_change != null ? `${metrics.water_area_change.toFixed(1)}%` : "—"} />
              <Row label="Cloud cover" val={`${metrics.cloud_cover?.toFixed(0)}%`} />
            </div>
          </div>
        </div>

        {/* TIME SERIES */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard title="NDWI + Water fraction" mono="// Water spread over time">
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs><linearGradient id="ndwiG" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#7BA8C2" stopOpacity={0.5} /><stop offset="100%" stopColor="#7BA8C2" stopOpacity={0.05} /></linearGradient></defs>
                <CartesianGrid stroke="#E3E0D8" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} interval={2} />
                <YAxis tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                <Tooltip contentStyle={{ fontFamily: "IBM Plex Mono", fontSize: 12, borderRadius: 0, border: "1px solid #1C3326" }} />
                <Area type="monotone" dataKey="ndwi" stroke="#1C3326" strokeWidth={2} fill="url(#ndwiG)" />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Turbidity · Chlorophyll · BGA · TSS" mono="// Water quality indices">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#E3E0D8" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} interval={2} />
                <YAxis tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                <Tooltip contentStyle={{ fontFamily: "IBM Plex Mono", fontSize: 12, borderRadius: 0, border: "1px solid #1C3326" }} />
                <Line type="monotone" dataKey="turb" stroke="#C85A3C" strokeWidth={2} dot={false} name="Turbidity" />
                <Line type="monotone" dataKey="chl" stroke="#5B7A5D" strokeWidth={2} dot={false} name="Chlorophyll" />
                <Line type="monotone" dataKey="bga" stroke="#E8A365" strokeWidth={2} dot={false} name="BGA" />
                <Line type="monotone" dataKey="tss" stroke="#8E9287" strokeWidth={2} dot={false} name="TSS" />
              </LineChart>
            </ResponsiveContainer>
            <div className="mt-3 flex flex-wrap gap-4 font-mono text-[10px] uppercase tracking-widest">
              <Legend c="#C85A3C" l="Turbidity" />
              <Legend c="#5B7A5D" l="Chlorophyll" />
              <Legend c="#E8A365" l="BGA" />
              <Legend c="#8E9287" l="TSS" />
            </div>
          </ChartCard>
        </div>

        {/* BATHYMETRY + WATER HISTORY */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard title="Bathymetry · Hypsometric curve" mono={`// ${terrain?.bathymetry_source || "loading"}`}>
            {loadingExtras && !terrain && <SkeletonChart />}
            {terrain && (
              <>
                <div className="grid grid-cols-3 gap-3 mb-3 font-mono text-[10px]">
                  <Stat label="Max depth" val={terrain.max_depth_m != null ? `${terrain.max_depth_m.toFixed(1)} m` : "—"} />
                  <Stat label="Mean depth" val={terrain.mean_depth_m != null ? `${terrain.mean_depth_m.toFixed(1)} m` : "—"} />
                  <Stat label="Volume" val={((terrain.total_volume_mcm ?? terrain.volume_estimate_mcm) != null) ? `${(terrain.total_volume_mcm ?? terrain.volume_estimate_mcm).toFixed(2)} MCM` : "—"} />
                </div>
                {terrain.elevation_grid && terrain.elevation_grid.length > 0 && (
                  <div data-testid="terrain-3d-wrap" className="border border-[#1C3326] mb-3 relative overflow-hidden">
                    <div className="absolute top-2 left-2 z-10 pointer-events-none">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[#E8A365] bg-[#0E1A13]/70 px-2 py-1">// 3D BATHYMETRY · DRAG TO ROTATE</span>
                    </div>
                    <Terrain3D elevationGrid={terrain.elevation_grid} height={280} />
                  </div>
                )}
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={bathyData} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#E3E0D8" vertical={false} />
                    <XAxis dataKey="area" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} label={{ value: "Area (km²)", fontSize: 9, position: "insideBottom" }} />
                    <YAxis yAxisId="l" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                    <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                    <Tooltip contentStyle={{ fontFamily: "IBM Plex Mono", fontSize: 11, borderRadius: 0, border: "1px solid #1C3326" }} />
                    <Line yAxisId="l" type="monotone" dataKey="elev" stroke="#1C3326" strokeWidth={2} dot={false} name="Elevation (m)" />
                    <Line yAxisId="r" type="monotone" dataKey="volume" stroke="#7BA8C2" strokeWidth={2} dot={false} name="Volume (MCM)" />
                  </LineChart>
                </ResponsiveContainer>
                <div className="mt-2 flex gap-4 font-mono text-[10px] uppercase tracking-widest">
                  <Legend c="#1C3326" l="Elevation" />
                  <Legend c="#7BA8C2" l="Volume" />
                </div>
              </>
            )}
          </ChartCard>

          <ChartCard title="Water history · monthly" mono="// ICESat-2 + JRC + Sentinel-2">
            {loadingExtras && !waterHist && <SkeletonChart />}
            {waterHist && (
              <>
                <div className="grid grid-cols-2 gap-3 mb-3 font-mono text-[10px]">
                  <Stat label="Months" val={(waterHist.monthly_data || waterHist.monthly || []).length} />
                  <Stat label="Method" val={waterHist.elevation_source || (waterHist.monthly_data?.[0]?.elev_source) || "hypso"} />
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={waterHistData} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                    <defs><linearGradient id="volG" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#5B7A5D" stopOpacity={0.5} /><stop offset="100%" stopColor="#5B7A5D" stopOpacity={0.05} /></linearGradient></defs>
                    <CartesianGrid stroke="#E3E0D8" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} interval={5} />
                    <YAxis tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                    <Tooltip contentStyle={{ fontFamily: "IBM Plex Mono", fontSize: 11, borderRadius: 0, border: "1px solid #1C3326" }} />
                    <Area type="monotone" dataKey="volume" stroke="#5B7A5D" strokeWidth={2} fill="url(#volG)" name="Volume (MCM)" />
                  </AreaChart>
                </ResponsiveContainer>
              </>
            )}
          </ChartCard>
        </div>

        {/* INTERVENTIONS */}
        <div>
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// INTERVENTIONS</span>
              <h2 className="font-display font-black text-3xl text-[#1C3326] mt-1 tracking-tighter">Actions to restore health</h2>
            </div>
            <div className="font-mono text-[10px] text-[#8E9287]">Claude Sonnet 4.5</div>
          </div>
          <div className="space-y-3">
            {(insights.interventions || []).map((a, i) => (
              <div key={i} data-testid={`action-${i}`} className="border border-[#E3E0D8] bg-white p-5 flex items-start gap-4">
                <div className="w-10 h-10 flex-shrink-0 bg-[#1C3326] text-[#F7F5F0] flex items-center justify-center font-display font-bold">{i + 1}</div>
                <div className="text-[#1C3326] leading-relaxed">{a}</div>
              </div>
            ))}
          </div>
        </div>

        {/* CSR CARD */}
        {insights.csr_opportunity && (
          <div className="border border-[#1C3326] bg-[#1C3326] text-[#F7F5F0] p-8 lg:p-10 relative overflow-hidden">
            <div className="absolute inset-0 grid-pattern opacity-10" />
            <div className="relative">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#E8A365]">
                <IndianRupee className="w-3.5 h-3.5" /> // CSR / ESG OPPORTUNITY
              </div>
              <div className="mt-3 font-display font-bold text-2xl lg:text-3xl tracking-tight leading-snug max-w-4xl">
                {insights.csr_opportunity}
              </div>
              <button data-testid="btn-share-community" onClick={shareReport} className="mt-6 inline-flex items-center gap-2 bg-[#E8A365] text-[#1C3326] px-6 py-3 hover:bg-[#F7F5F0]">
                <Share2 className="w-4 h-4" /> Share this brief
              </button>
            </div>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}

const ChartCard = ({ title, mono, children }) => (
  <div className="border border-[#E3E0D8] bg-white p-5">
    <div className="flex items-baseline justify-between mb-3">
      <h3 className="font-display font-bold text-lg text-[#1C3326] tracking-tight">{title}</h3>
      <span className="font-mono text-[10px] uppercase tracking-widest text-[#8E9287]">{mono}</span>
    </div>
    {children}
  </div>
);

const Row = ({ label, val }) => (
  <div className="flex justify-between text-[#1C3326]"><span className="text-[#8E9287] uppercase">{label}</span><span>{val ?? "—"}</span></div>
);

const Stat = ({ label, val }) => (
  <div className="border border-[#E3E0D8] p-2">
    <div className="text-[#8E9287] uppercase tracking-widest text-[9px]">{label}</div>
    <div className="text-[#1C3326] font-display font-bold text-sm mt-0.5">{val}</div>
  </div>
);

const Legend = ({ c, l }) => (
  <span className="flex items-center gap-2"><span className="w-3 h-0.5" style={{ background: c }} /> {l}</span>
);

const SkeletonChart = () => (
  <div className="h-40 flex items-center justify-center text-[#8E9287] font-mono text-xs">
    <Loader2 className="w-4 h-4 animate-spin mr-2" /> Computing…
  </div>
);
