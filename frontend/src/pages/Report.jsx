import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { api } from "../lib/api";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, ResponsiveContainer, ReferenceLine
} from "recharts";
import { Download, Share2, ArrowLeft, TrendingDown, TrendingUp, AlertTriangle, CheckCircle2, Sparkles, MapPin, Loader2 } from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { toast } from "sonner";

const SEVERITY_COLOR = {
  low: "#5B7A5D",
  medium: "#E8A365",
  high: "#C85A3C",
  critical: "#8B2C1A",
};
const TREND_COLOR = {
  improving: "#5B7A5D",
  stable: "#7BA8C2",
  degrading: "#E8A365",
  severely_degrading: "#C85A3C",
};

export default function Report() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const pdfRef = useRef(null);

  useEffect(() => {
    api.getReport(id).then(setReport).catch(() => toast.error("Report not found"));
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
      const imgW = pdfW;
      const imgH = (canvas.height * pdfW) / canvas.width;
      let heightLeft = imgH;
      let position = 0;
      pdf.addImage(imgData, "JPEG", 0, position, imgW, imgH);
      heightLeft -= pdfH;
      while (heightLeft > 0) {
        position = heightLeft - imgH;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, position, imgW, imgH);
        heightLeft -= pdfH;
      }
      pdf.save(`${report.lake_name.replace(/\s+/g, "_")}_health_report.pdf`);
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
    const text = report?.ai_analysis?.community_message || `Check ${report?.lake_name}'s health report`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${report?.lake_name} · JAL·PATRA`, text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast.success("Link copied to clipboard");
      }
    } catch { /* user cancelled */ }
  };

  if (!report) {
    return (
      <div className="min-h-screen bg-[#F7F5F0]">
        <Header />
        <div className="max-w-4xl mx-auto px-6 py-24 flex items-center gap-3 text-[#5B7A5D]">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading report…
        </div>
      </div>
    );
  }

  const ai = report.ai_analysis || {};
  const summary = report.summary || {};
  const ts = report.timeseries || [];
  const trend = ai.trend_verdict || "stable";
  const trendColor = TREND_COLOR[trend] || "#7BA8C2";

  const areaData = ts.map(p => ({ period: p.period, area: p.surface_area_km2 }));
  const qualityData = ts.map(p => ({ period: p.period, ndwi: p.ndwi, turbidity: p.turbidity_ntu, chla: p.chlorophyll_a }));
  const weedData = ts.map(p => ({ period: p.period, weed: p.weed_coverage_pct }));

  const healthPct = Math.max(0, Math.min(100, summary.health_score || 0));

  return (
    <div className="min-h-screen bg-[#F7F5F0]">
      <Header />

      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-6 flex items-center justify-between">
        <button
          data-testid="btn-back"
          onClick={() => navigate("/analyze")}
          className="inline-flex items-center gap-2 text-sm text-[#1C3326] hover:text-[#C85A3C] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Analyze another lake
        </button>
        <div className="flex items-center gap-2">
          <button
            data-testid="btn-share"
            onClick={shareReport}
            className="inline-flex items-center gap-2 border border-[#1C3326] px-4 py-2 text-sm text-[#1C3326] hover:bg-[#1C3326] hover:text-[#F7F5F0] transition-colors"
          >
            <Share2 className="w-4 h-4" strokeWidth={1.5} /> Share
          </button>
          <button
            data-testid="btn-download-pdf"
            onClick={downloadPdf}
            disabled={downloading}
            className="inline-flex items-center gap-2 bg-[#1C3326] text-[#F7F5F0] px-4 py-2 text-sm hover:bg-[#C85A3C] transition-colors disabled:opacity-60"
          >
            {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" strokeWidth={1.5} />}
            Download PDF
          </button>
        </div>
      </div>

      <div ref={pdfRef} data-testid="report-canvas" className="max-w-7xl mx-auto px-6 lg:px-10 pb-16 space-y-6">
        {/* HERO */}
        <div className="border border-[#1C3326] bg-white p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-[#5B7A5D]">
              <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} />
              {report.state || "India"} · {report.lat.toFixed(4)}, {report.lng.toFixed(4)} · Analyzed {new Date(report.created_at).toLocaleDateString()}
            </div>
            <h1 data-testid="report-lake-name" className="font-display font-black text-5xl lg:text-6xl text-[#1C3326] tracking-tighter mt-3 leading-none">
              {report.lake_name}
            </h1>
            <div className="font-mono text-xs uppercase tracking-widest text-[#8E9287] mt-3">
              // 5-YEAR VERDICT · {summary.start_period} → {summary.end_period}
            </div>
            <p className="text-lg text-[#1C3326] leading-relaxed mt-5 max-w-3xl">
              {ai.executive_summary}
            </p>
            <div className="mt-6 inline-flex items-center gap-2 px-3 py-1.5 border" style={{ borderColor: trendColor, color: trendColor }}>
              {trend.includes("degrad") ? <TrendingDown className="w-4 h-4" /> : trend === "improving" ? <TrendingUp className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              <span className="font-mono text-xs uppercase tracking-widest">{trend.replace(/_/g, " ")}</span>
            </div>
          </div>

          <div className="border border-[#E3E0D8] bg-[#F7F5F0] p-6">
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#5B7A5D]">// HEALTH SCORE</div>
            <div data-testid="health-score" className="font-display font-black text-7xl mt-2 tracking-tighter" style={{ color: healthPct > 60 ? "#5B7A5D" : healthPct > 35 ? "#E8A365" : "#C85A3C" }}>
              {healthPct.toFixed(0)}
            </div>
            <div className="font-mono text-xs text-[#8E9287]">/ 100</div>
            <div className="mt-4 text-lg font-display font-bold" style={{ color: healthPct > 60 ? "#5B7A5D" : healthPct > 35 ? "#E8A365" : "#C85A3C" }}>
              {summary.health_status}
            </div>
            <div className="h-2 bg-[#E3E0D8] mt-4 relative">
              <div className="h-full" style={{ width: `${healthPct}%`, background: healthPct > 60 ? "#5B7A5D" : healthPct > 35 ? "#E8A365" : "#C85A3C" }} />
            </div>
          </div>
        </div>

        {/* KEY METRICS STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricStat
            label="Surface area"
            value={`${summary.surface_area_end_km2} km²`}
            change={summary.surface_area_change_pct}
            invert={false}
          />
          <MetricStat
            label="NDWI (water)"
            value={summary.ndwi_end}
            change={(summary.ndwi_change * 100).toFixed(1)}
            unit="%"
            invert={false}
          />
          <MetricStat
            label="Weed coverage"
            value={`${summary.weed_coverage_end_pct}%`}
            change={summary.weed_coverage_change_pct}
            invert={true}
          />
          <MetricStat
            label="Turbidity"
            value={`${summary.turbidity_end_ntu} NTU`}
            change={((summary.turbidity_change_ntu / (summary.turbidity_start_ntu || 1)) * 100).toFixed(1)}
            invert={true}
          />
        </div>

        {/* CHARTS BENTO */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard title="Surface area · km²" mono="// NDWI-derived extent per quarter">
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={areaData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="areaG" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#7BA8C2" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#7BA8C2" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#E3E0D8" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} interval={3} />
                <YAxis tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                <Tooltip contentStyle={{ fontFamily: "IBM Plex Mono", fontSize: 12, borderRadius: 0, border: "1px solid #1C3326" }} />
                <Area type="monotone" dataKey="area" stroke="#1C3326" strokeWidth={2} fill="url(#areaG)" />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Weed & algae coverage · %" mono="// Water hyacinth + bloom footprint">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={weedData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#E3E0D8" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} interval={3} />
                <YAxis tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                <Tooltip contentStyle={{ fontFamily: "IBM Plex Mono", fontSize: 12, borderRadius: 0, border: "1px solid #1C3326" }} />
                <Bar dataKey="weed" fill="#C85A3C" />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Water quality trends" mono="// NDWI (water) & turbidity (NTU)" span="lg:col-span-2">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={qualityData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#E3E0D8" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} interval={2} />
                <YAxis yAxisId="l" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} />
                <Tooltip contentStyle={{ fontFamily: "IBM Plex Mono", fontSize: 12, borderRadius: 0, border: "1px solid #1C3326" }} />
                <Line yAxisId="l" type="monotone" dataKey="ndwi" stroke="#5B7A5D" strokeWidth={2} dot={false} name="NDWI" />
                <Line yAxisId="r" type="monotone" dataKey="turbidity" stroke="#C85A3C" strokeWidth={2} dot={false} name="Turbidity (NTU)" />
                <Line yAxisId="r" type="monotone" dataKey="chla" stroke="#E8A365" strokeWidth={2} dot={false} name="Chlorophyll-a" />
              </LineChart>
            </ResponsiveContainer>
            <div className="mt-3 flex gap-6 font-mono text-[10px] uppercase tracking-widest">
              <span className="flex items-center gap-2"><span className="w-3 h-0.5 bg-[#5B7A5D]" /> NDWI</span>
              <span className="flex items-center gap-2"><span className="w-3 h-0.5 bg-[#C85A3C]" /> Turbidity</span>
              <span className="flex items-center gap-2"><span className="w-3 h-0.5 bg-[#E8A365]" /> Chlorophyll-a</span>
            </div>
          </ChartCard>
        </div>

        {/* KEY FINDINGS */}
        <div>
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// AI FINDINGS</span>
              <h2 className="font-display font-black text-3xl text-[#1C3326] mt-1 tracking-tighter">What the satellites saw</h2>
            </div>
            <div className="font-mono text-[10px] text-[#8E9287]">Claude Sonnet 4.5</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(ai.key_findings || []).map((f, i) => (
              <div key={i} data-testid={`finding-${i}`} className="border border-[#E3E0D8] bg-white p-5 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1 h-full" style={{ background: SEVERITY_COLOR[f.severity] || "#5B7A5D" }} />
                <div className="pl-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-lg text-[#1C3326] tracking-tight">{f.title}</h3>
                    <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: SEVERITY_COLOR[f.severity] || "#5B7A5D" }}>
                      {f.severity}
                    </span>
                  </div>
                  <p className="text-sm text-[#1C3326]/80 leading-relaxed mt-2">{f.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* INSIGHTS TRIO */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <InsightBlock label="Surface area" body={ai.surface_area_insight} />
          <InsightBlock label="Water quality" body={ai.water_quality_insight} />
          <InsightBlock label="Weeds & algae" body={ai.weed_algae_insight} />
        </div>

        {/* ROOT CAUSES */}
        {ai.root_causes && ai.root_causes.length > 0 && (
          <div className="border border-[#E3E0D8] bg-white p-6">
            <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// ROOT CAUSES</span>
            <h2 className="font-display font-bold text-2xl text-[#1C3326] mt-1 tracking-tight">Likely drivers of change</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {ai.root_causes.map((c, i) => (
                <span key={i} className="inline-flex items-center gap-2 border border-[#1C3326] px-3 py-1.5 text-sm text-[#1C3326]">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#C85A3C]" strokeWidth={1.5} />
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ACTION ITEMS */}
        <div>
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// TO-DO</span>
              <h2 className="font-display font-black text-3xl text-[#1C3326] mt-1 tracking-tighter">Actions to restore health</h2>
            </div>
          </div>
          <div className="space-y-3">
            {(ai.action_items || []).map((a, i) => (
              <div key={i} data-testid={`action-${i}`} className="border border-[#E3E0D8] bg-white p-5 flex flex-col md:flex-row gap-4">
                <div className="md:w-40 flex-shrink-0">
                  <div className="font-mono text-[10px] uppercase tracking-widest px-2 py-1 inline-block border" style={{
                    borderColor: a.priority === "immediate" ? "#C85A3C" : a.priority === "short_term" ? "#E8A365" : "#5B7A5D",
                    color: a.priority === "immediate" ? "#C85A3C" : a.priority === "short_term" ? "#E8A365" : "#5B7A5D",
                  }}>
                    {(a.priority || "").replace(/_/g, " ")}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="font-display font-bold text-lg text-[#1C3326] tracking-tight">{a.action}</div>
                  <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-[#1C3326]/80">
                    <div><span className="font-mono text-[10px] uppercase text-[#8E9287] mr-2">RESPONSIBLE</span>{a.responsible}</div>
                    <div><span className="font-mono text-[10px] uppercase text-[#8E9287] mr-2">IMPACT</span>{a.impact}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* COMMUNITY CARD */}
        {ai.community_message && (
          <div className="border border-[#1C3326] bg-[#1C3326] text-[#F7F5F0] p-8 lg:p-10 relative overflow-hidden">
            <div className="absolute inset-0 grid-pattern opacity-10" />
            <div className="relative flex flex-col lg:flex-row items-start lg:items-center gap-6 justify-between">
              <div className="flex-1">
                <div className="font-mono text-[11px] uppercase tracking-widest text-[#E8A365]">// SHARE THIS</div>
                <div className="font-display font-black text-3xl lg:text-4xl mt-2 tracking-tighter leading-tight max-w-3xl">
                  {ai.community_message}
                </div>
              </div>
              <button
                data-testid="btn-share-community"
                onClick={shareReport}
                className="inline-flex items-center gap-2 bg-[#E8A365] text-[#1C3326] px-6 py-3 hover:bg-[#F7F5F0] transition-colors"
              >
                <Share2 className="w-4 h-4" strokeWidth={1.5} /> Share now
              </button>
            </div>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}

const ChartCard = ({ title, mono, children, span = "" }) => (
  <div className={`${span} border border-[#E3E0D8] bg-white p-5`}>
    <div className="flex items-baseline justify-between mb-3">
      <h3 className="font-display font-bold text-lg text-[#1C3326] tracking-tight">{title}</h3>
      <span className="font-mono text-[10px] uppercase tracking-widest text-[#8E9287]">{mono}</span>
    </div>
    {children}
  </div>
);

const MetricStat = ({ label, value, change, unit = "%", invert }) => {
  const num = parseFloat(change);
  const isBad = invert ? num > 0 : num < 0;
  const color = isBad ? "#C85A3C" : "#5B7A5D";
  return (
    <div className="border border-[#E3E0D8] bg-white p-5">
      <div className="font-mono text-[10px] uppercase tracking-widest text-[#8E9287]">{label}</div>
      <div className="font-display font-black text-3xl text-[#1C3326] mt-2 tracking-tighter">{value}</div>
      <div className="font-mono text-xs mt-2 flex items-center gap-1" style={{ color }}>
        {isBad ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
        {num > 0 ? "+" : ""}{num}{unit} in 5 yrs
      </div>
    </div>
  );
};

const InsightBlock = ({ label, body }) => (
  <div className="border border-[#E3E0D8] bg-white p-6">
    <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#5B7A5D]">
      <Sparkles className="w-3 h-3" strokeWidth={1.5} /> {label}
    </div>
    <p className="text-[15px] text-[#1C3326] leading-relaxed mt-3">{body}</p>
  </div>
);
