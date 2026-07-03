import React, { useState, useEffect, useCallback } from "react";

interface SlideProps { active: boolean; }

// ── Helpers ────────────────────────────────────────────────────────────────────
const Tag: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = "sky" }) => {
  const colors: Record<string, string> = {
    sky: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    violet: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  };
  return (
    <span className={`inline-block text-sm px-4 py-1.5 rounded-full border font-medium ${colors[color] ?? colors.sky}`}>
      {children}
    </span>
  );
};

const StatCard: React.FC<{ value: string; label: string; sub?: string; color?: string }> = ({ value, label, sub, color = "sky" }) => {
  const border: Record<string, string> = { sky: "border-sky-500/30", emerald: "border-emerald-500/30", amber: "border-amber-500/30", violet: "border-violet-500/30" };
  const text: Record<string, string> = { sky: "text-sky-400", emerald: "text-emerald-400", amber: "text-amber-400", violet: "text-violet-400" };
  return (
    <div className={`bg-slate-900 border ${border[color] ?? border.sky} rounded-2xl px-6 py-7 flex flex-col gap-2 text-center`}>
      <span className={`text-5xl font-bold ${text[color] ?? text.sky}`}>{value}</span>
      <span className="text-base font-semibold text-white">{label}</span>
      {sub && <span className="text-sm text-slate-400">{sub}</span>}
    </div>
  );
};

// ── Slides ─────────────────────────────────────────────────────────────────────

const TitleSlide: React.FC<SlideProps> = ({ active }) => (
  <div className={`h-full w-full flex flex-col items-center justify-center text-center px-20 transition-all duration-700 ${active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
    <div className="absolute w-[700px] h-[700px] rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />
    <div className="relative z-10 flex flex-col items-center gap-10 w-full">
      <div className="w-32 h-32 rounded-3xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-6xl shadow-2xl shadow-sky-500/25">
        🛰️
      </div>
      <div className="space-y-5">
        <h1 className="text-7xl font-bold text-white leading-tight tracking-tight">WRI Lake Intelligence</h1>
        <p className="text-3xl text-sky-400 font-medium">Satellite-powered freshwater monitoring for India</p>
      </div>
      <p className="text-slate-400 text-2xl max-w-3xl leading-relaxed text-center">
        Click any lake on a map. Get instant water quality analysis, 5-year history,
        and AI-powered conservation recommendations — no sensors, no fieldwork.
      </p>
      <div className="flex flex-wrap justify-center gap-4 pt-2">
        <Tag color="sky">Google Earth Engine</Tag>
        <Tag color="emerald">Sentinel-2 Satellite</Tag>
        <Tag color="violet">OpenAI GPT-4o</Tag>
        <Tag color="amber">WRI India Hackathon</Tag>
      </div>
    </div>
  </div>
);

const ProblemSlide: React.FC<SlideProps> = ({ active }) => {
  const problems = [
    { icon: "📡", title: "No ground sensors", desc: "Most Indian lakes have zero monitoring infrastructure" },
    { icon: "🗂️", title: "No data for decisions", desc: "NGOs & CSR teams can't tell which lakes need help most" },
    { icon: "📉", title: "Degradation goes undetected", desc: "Algal blooms, siltation, weed overgrowth — invisible until severe" },
    { icon: "📋", title: "ESG reporting gap", desc: "BRSR frameworks need verifiable environmental impact data" },
  ];
  return (
    <div className={`h-full flex flex-col justify-center px-24 transition-all duration-700 ${active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
      <div className="w-full space-y-8">
        <div className="space-y-3">
          <p className="text-sky-400 text-sm font-semibold uppercase tracking-widest">The Problem</p>
          <h2 className="text-5xl font-bold text-white leading-tight">
            India has 5 million lakes.<br />
            <span className="text-slate-400">Almost none are monitored.</span>
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-5">
          {problems.map((p, i) => (
            <div key={i} className="bg-slate-900 border border-slate-700 rounded-2xl p-7 flex gap-5 items-start">
              <span className="text-4xl">{p.icon}</span>
              <div>
                <p className="text-white font-semibold text-lg">{p.title}</p>
                <p className="text-slate-400 text-base mt-1">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const SolutionSlide: React.FC<SlideProps> = ({ active }) => (
  <div className={`h-full flex flex-col justify-center px-24 transition-all duration-700 ${active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
    <div className="w-full space-y-10">
      <div className="space-y-3">
        <p className="text-emerald-400 text-sm font-semibold uppercase tracking-widest">Our Solution</p>
        <h2 className="text-5xl font-bold text-white leading-tight">
          Any lake. Anywhere in India.<br />
          <span className="text-emerald-400">Analysed in under a minute.</span>
        </h2>
      </div>
      <div className="flex items-center gap-4">
        {[
          { icon: "🖱️", label: "Click a lake\non the map" },
          { icon: "🛰️", label: "Satellite boundary\nextracted automatically" },
          { icon: "📊", label: "Water quality\nanalysis runs" },
          { icon: "🤖", label: "AI insights\ngenerated" },
        ].map((step, i) => (
          <React.Fragment key={i}>
            <div className="flex-1 bg-slate-900 border border-slate-700 rounded-2xl p-7 text-center space-y-3">
              <div className="text-4xl">{step.icon}</div>
              <p className="text-slate-300 text-sm font-medium leading-snug whitespace-pre-line">{step.label}</p>
            </div>
            {i < 3 && <div className="text-slate-600 text-3xl flex-shrink-0">→</div>}
          </React.Fragment>
        ))}
      </div>
      <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-6">
        <p className="text-emerald-300 text-xl font-medium text-center">
          No sensors. No fieldwork. No expertise required.{" "}
          <span className="text-slate-400 font-normal">Just satellite data and AI.</span>
        </p>
      </div>
    </div>
  </div>
);

const MetricsSlide: React.FC<SlideProps> = ({ active }) => {
  const metrics = [
    { icon: "💧", name: "Water Health", desc: "Is the lake actually full of water?" },
    { icon: "🌫️", name: "Turbidity", desc: "How murky or clear is the water?" },
    { icon: "🦠", name: "Algal Bloom", desc: "Blue-green algae / toxin risk" },
    { icon: "🌿", name: "Weed Coverage", desc: "How much is choked by weeds?" },
    { icon: "🪨", name: "Siltation", desc: "Sediment load clogging the lake" },
    { icon: "☀️", name: "Clarity", desc: "Optical transparency of the water" },
  ];
  return (
    <div className={`h-full flex flex-col justify-center px-24 transition-all duration-700 ${active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
      <div className="w-full space-y-8">
        <div className="space-y-3">
          <p className="text-violet-400 text-sm font-semibold uppercase tracking-widest">What We Measure</p>
          <h2 className="text-5xl font-bold text-white leading-tight">
            6 water quality signals,<br />
            <span className="text-violet-400">from space.</span>
          </h2>
        </div>
        <div className="grid grid-cols-3 gap-5">
          {metrics.map((m, i) => (
            <div key={i} className="bg-slate-900 border border-slate-700 rounded-2xl p-6 flex items-start gap-4">
              <span className="text-3xl">{m.icon}</span>
              <div>
                <p className="text-white font-semibold text-base">{m.name}</p>
                <p className="text-slate-400 text-sm mt-1">{m.desc}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-3 flex-wrap">
          <Tag color="sky">24-month trend analysis</Tag>
          <Tag color="violet">Terrain-integrated volume</Tag>
          <Tag color="emerald">5-year water history</Tag>
          <Tag color="amber">Cloud confidence flagging</Tag>
        </div>
      </div>
    </div>
  );
};

const UseCasesSlide: React.FC<SlideProps> = ({ active }) => {
  const users = [
    { icon: "🏢", who: "CSR Teams", what: "Identify lakes to fund. Get investment estimates in ₹ crore and ESG alignment analysis." },
    { icon: "🌱", who: "NGOs & Conservation Groups", what: "Monitor lake health over time. Know exactly what intervention is needed and where." },
    { icon: "🏙️", who: "Urban Local Bodies", what: "Track weed, encroachment, and siltation across city lakes — no field visits needed." },
    { icon: "📊", who: "BRSR / ESG Reporters", what: "Generate satellite-backed evidence of water body health for sustainability reports." },
  ];
  return (
    <div className={`h-full flex flex-col justify-center px-24 transition-all duration-700 ${active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
      <div className="w-full space-y-8">
        <div className="space-y-3">
          <p className="text-amber-400 text-sm font-semibold uppercase tracking-widest">Who It's For</p>
          <h2 className="text-5xl font-bold text-white leading-tight">
            Built for the people<br />
            <span className="text-amber-400">doing the conservation work.</span>
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-5">
          {users.map((u, i) => (
            <div key={i} className="bg-slate-900 border border-slate-700 rounded-2xl p-7 flex gap-5">
              <span className="text-4xl">{u.icon}</span>
              <div>
                <p className="text-white font-semibold text-lg">{u.who}</p>
                <p className="text-slate-400 text-base mt-2 leading-relaxed">{u.what}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const AISlide: React.FC<SlideProps> = ({ active }) => (
  <div className={`h-full flex flex-col justify-center px-24 transition-all duration-700 ${active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
    <div className="w-full space-y-6">
      <div className="space-y-3">
        <p className="text-violet-400 text-sm font-semibold uppercase tracking-widest">AI-Powered Insights</p>
        <h2 className="text-5xl font-bold text-white leading-tight">
          Not just numbers —<br />
          <span className="text-violet-400">actionable recommendations.</span>
        </h2>
      </div>
      <div className="bg-slate-900 border border-violet-500/30 rounded-2xl p-7 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-amber-400" />
            <span className="text-white font-semibold text-lg">Powai Lake, Mumbai</span>
          </div>
          <span className="text-sm px-4 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
            Moderate Health
          </span>
        </div>
        <p className="text-slate-300 text-base leading-relaxed border-l-2 border-violet-500/50 pl-5">
          "Lake shows elevated turbidity and early signs of blue-green algae proliferation along the northern shoreline.
          Weed coverage has increased 12% over the last 8 months. Immediate aeration and desilting intervention recommended."
        </p>
        <div className="space-y-2">
          <p className="text-slate-500 text-xs uppercase tracking-widest font-semibold">Recommended Interventions</p>
          {[
            "🔵 Install solar-powered aerators — reduces algae risk",
            "🟡 Emergency desilting in north zone — restore 15% volume",
            "🟢 Floating wetlands along eastern bank — natural filtration",
          ].map((item, i) => (
            <div key={i} className="text-base text-slate-300 bg-slate-800/50 px-4 py-3 rounded-xl">{item}</div>
          ))}
        </div>
        <div className="bg-sky-500/10 border border-sky-500/20 rounded-xl px-5 py-4">
          <p className="text-sky-300 text-base">
            💼 <span className="font-semibold">CSR Opportunity:</span> ₹3–6 crore investment over 18 months.
            Qualifies for BRSR Category A water stewardship reporting.
          </p>
        </div>
      </div>
    </div>
  </div>
);

const ImpactSlide: React.FC<SlideProps> = ({ active }) => (
  <div className={`h-full flex flex-col justify-center px-24 transition-all duration-700 ${active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
    <div className="w-full space-y-8">
      <div className="space-y-3">
        <p className="text-emerald-400 text-sm font-semibold uppercase tracking-widest">Scale & Impact</p>
        <h2 className="text-5xl font-bold text-white leading-tight">
          Built to work at<br />
          <span className="text-emerald-400">national scale.</span>
        </h2>
      </div>
      <div className="grid grid-cols-4 gap-5">
        <StatCard value="5M+" label="Lakes in India" sub="addressable with this tool" color="sky" />
        <StatCard value="10m" label="Satellite resolution" sub="Sentinel-2 imagery" color="emerald" />
        <StatCard value="5 yrs" label="Historical data" sub="per lake, on demand" color="violet" />
        <StatCard value="~60s" label="Full analysis" sub="no fieldwork needed" color="amber" />
      </div>
      <div className="grid grid-cols-3 gap-5">
        {[
          { icon: "🛰️", text: "Sentinel-2 satellite passes every 5 days" },
          { icon: "🌏", text: "Works for any lake in India, right now" },
          { icon: "🔄", text: "Analysis updates as new imagery arrives" },
        ].map((item, i) => (
          <div key={i} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex gap-4 items-start">
            <span className="text-3xl">{item.icon}</span>
            <p className="text-slate-300 text-base leading-snug">{item.text}</p>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const TechSlide: React.FC<SlideProps> = ({ active }) => {
  const stack = [
    { layer: "Frontend", items: ["React + TypeScript", "Leaflet Maps", "Three.js 3D"], color: "sky" },
    { layer: "Backend", items: ["FastAPI (Python)", "Pydantic", "Parallel APIs"], color: "violet" },
    { layer: "Satellite", items: ["Google Earth Engine", "Sentinel-2 SR", "Copernicus DEM", "GLOBathy Bathymetry", "ICESat-2 ATL13"], color: "emerald" },
    { layer: "AI / Data", items: ["OpenAI GPT-4o-mini", "JRC Water Dataset", "OSM Geocoding"], color: "amber" },
  ];
  const border: Record<string, string> = { sky: "border-sky-500/30", violet: "border-violet-500/30", emerald: "border-emerald-500/30", amber: "border-amber-500/30" };
  const text: Record<string, string> = { sky: "text-sky-400", violet: "text-violet-400", emerald: "text-emerald-400", amber: "text-amber-400" };
  return (
    <div className={`h-full flex flex-col justify-center px-24 transition-all duration-700 ${active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
      <div className="w-full space-y-8">
        <div className="space-y-3">
          <p className="text-sky-400 text-sm font-semibold uppercase tracking-widest">Under the Hood</p>
          <h2 className="text-5xl font-bold text-white leading-tight">
            Best-in-class tools,<br />
            <span className="text-sky-400">assembled for conservation.</span>
          </h2>
        </div>
        <div className="grid grid-cols-4 gap-5">
          {stack.map((s, i) => (
            <div key={i} className={`bg-slate-900 border ${border[s.color]} rounded-2xl p-7 space-y-4`}>
              <p className={`text-sm font-bold uppercase tracking-widest ${text[s.color]}`}>{s.layer}</p>
              <ul className="space-y-3">
                {s.items.map((item, j) => (
                  <li key={j} className="text-slate-300 text-base flex items-center gap-3">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${text[s.color]} bg-current`} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const CTASlide: React.FC<SlideProps> = ({ active }) => (
  <div className={`h-full flex flex-col items-center justify-center text-center px-24 transition-all duration-700 ${active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
    <div className="absolute w-[700px] h-[700px] rounded-full bg-sky-500/8 blur-3xl pointer-events-none" />
    <div className="relative z-10 space-y-10 w-full max-w-4xl">
      <div className="w-20 h-20 rounded-3xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-4xl mx-auto">
        🌊
      </div>
      <div className="space-y-5">
        <h2 className="text-6xl font-bold text-white leading-tight">
          Every lake deserves<br />
          <span className="text-sky-400">a second chance.</span>
        </h2>
        <p className="text-slate-400 text-xl max-w-2xl mx-auto leading-relaxed">
          WRI Lake Intelligence gives NGOs, CSR teams, and conservationists
          the data they need to act — before it's too late.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-4">
        <div className="bg-sky-600 hover:bg-sky-500 transition-colors text-white font-semibold px-10 py-4 rounded-xl text-lg cursor-pointer shadow-lg shadow-sky-500/20">
          Try the Live Demo →
        </div>
        <div className="bg-slate-800 hover:bg-slate-700 transition-colors text-white font-medium px-10 py-4 rounded-xl text-lg cursor-pointer border border-slate-700">
          View on GitHub
        </div>
      </div>
      <div className="flex justify-center gap-6 text-slate-500 text-base">
        <span>Built at WRI India Hackathon 2025</span>
        <span>·</span>
        <span>Team FluxGen</span>
      </div>
    </div>
  </div>
);

// ── Registry ───────────────────────────────────────────────────────────────────
const SLIDES = [
  { id: "title", label: "Intro", component: TitleSlide },
  { id: "problem", label: "Problem", component: ProblemSlide },
  { id: "solution", label: "Solution", component: SolutionSlide },
  { id: "metrics", label: "What We Measure", component: MetricsSlide },
  { id: "usecases", label: "Who It's For", component: UseCasesSlide },
  { id: "ai", label: "AI Insights", component: AISlide },
  { id: "impact", label: "Impact", component: ImpactSlide },
  { id: "tech", label: "Tech", component: TechSlide },
  { id: "cta", label: "Closing", component: CTASlide },
];

// ── SlideDeck ──────────────────────────────────────────────────────────────────
const SlideDeck: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const [current, setCurrent] = useState(0);

  const prev = useCallback(() => setCurrent((c) => Math.max(0, c - 1)), []);
  const next = useCallback(() => setCurrent((c) => Math.min(SLIDES.length - 1, c + 1)), []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " ") next();
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") prev();
      if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [next, prev, onExit]);

  const SlideComponent = SLIDES[current].component;

  return (
    <div className="h-screen bg-slate-950 flex flex-col select-none overflow-hidden">
      {/* Top bar */}
      <div className="flex-shrink-0 flex items-center justify-between px-8 py-3 border-b border-slate-800 bg-slate-950/80 backdrop-blur z-50">
        <div className="flex items-center gap-2">
          <span className="text-sky-400 font-semibold">🛰️ WRI Lake Intelligence</span>
          <span className="text-slate-600 text-sm">— Hackathon Demo</span>
        </div>
        <div className="flex items-center gap-2">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`rounded-full transition-all duration-300 ${i === current ? "w-6 h-2.5 bg-sky-400" : "w-2.5 h-2.5 bg-slate-700 hover:bg-slate-500"}`}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>
        <button
          onClick={onExit}
          className="text-slate-400 hover:text-white text-sm flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-slate-800 transition-colors"
        >
          ✕ Exit
        </button>
      </div>

      {/* Slide content */}
      <div className="flex-1 relative overflow-hidden min-h-0">
        <SlideComponent active={true} />
      </div>

      {/* Bottom nav */}
      <div className="flex-shrink-0 flex items-center justify-between px-8 py-3 border-t border-slate-800 bg-slate-950/80 backdrop-blur">
        <button
          onClick={prev}
          disabled={current === 0}
          className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          ← Previous
        </button>
        <span className="text-slate-500 text-sm">
          <span className="text-white font-semibold">{SLIDES[current].label}</span>
          <span className="ml-3 text-slate-600">{current + 1} / {SLIDES.length}</span>
        </span>
        {current < SLIDES.length - 1 ? (
          <button onClick={next} className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium bg-sky-600 hover:bg-sky-500 text-white transition-colors shadow shadow-sky-500/20">
            Next →
          </button>
        ) : (
          <button onClick={onExit} className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition-colors">
            Launch App →
          </button>
        )}
      </div>
    </div>
  );
};

export default SlideDeck;
