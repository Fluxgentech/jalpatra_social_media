import React from "react";
import { Link } from "react-router-dom";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { ArrowRight, Satellite, ScanLine, Sparkles, FileText, Share2, ArrowUpRight, MapPin } from "lucide-react";

const HERO_IMG = "https://images.unsplash.com/photo-1497436072909-60f360e1d4b1?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1ODR8MHwxfHNlYXJjaHwxfHxhZXJpYWwlMjBsYWtlJTIwbGFuZHNjYXBlfGVufDB8fHx8MTc4MzA1MjIwN3ww&ixlib=rb-4.1.0&q=85";
const TEXTURE = "https://images.unsplash.com/photo-1732783384071-0cdb7bbbad94?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2NDJ8MHwxfHNlYXJjaHwxfHx0b3BvZ3JhcGhpYyUyMG1hcCUyMHRleHR1cmV8ZW58MHx8fHwxNzgzMDUyMjA2fDA&ixlib=rb-4.1.0&q=85";

export default function Landing() {
  return (
    <div data-testid="landing-page" className="min-h-screen bg-[#F7F5F0]">
      <Header variant="transparent" />

      {/* HERO */}
      <section className="relative -mt-16 pt-24 pb-20 overflow-hidden">
        <div className="absolute inset-0">
          <img src={HERO_IMG} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#1C3326]/85 via-[#1C3326]/70 to-[#1C3326]/95" />
          <img src={TEXTURE} alt="" className="absolute inset-0 w-full h-full object-cover opacity-[0.08] mix-blend-overlay" />
        </div>

        <div className="relative max-w-7xl mx-auto px-6 lg:px-10 pt-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-8 fade-up">
              <div className="inline-flex items-center gap-2 border border-[#F7F5F0]/30 px-3 py-1.5 mb-8">
                <span className="w-1.5 h-1.5 bg-[#E8A365] rounded-full terminal-pulse" />
                <span className="font-mono text-[11px] uppercase tracking-widest text-[#F7F5F0]/80">
                  Live · Sentinel-2 · 5 Year Analysis
                </span>
              </div>
              <h1 className="font-display font-black text-[#F7F5F0] text-5xl sm:text-6xl lg:text-[88px] leading-[0.95] tracking-tighter">
                Every lake<br/>
                <span className="text-[#E8A365]">has a story.</span><br/>
                Satellites can<br/>read it.
              </h1>
              <p className="mt-8 text-lg text-[#F7F5F0]/85 max-w-2xl leading-relaxed">
                Pick any lake in India. In under a minute, we analyze five years of satellite
                imagery for surface area, water quality, and weed spread — then hand you a
                citizen-grade action report powered by Claude Sonnet 4.5.
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-4">
                <Link
                  to="/analyze"
                  data-testid="hero-cta-analyze"
                  className="group inline-flex items-center gap-2 bg-[#E8A365] text-[#1C3326] px-6 py-4 font-medium hover:bg-[#F7F5F0] transition-colors"
                >
                  Analyze a lake
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" strokeWidth={1.75} />
                </Link>
                <a
                  href="#how"
                  data-testid="hero-cta-learn"
                  className="inline-flex items-center gap-2 border border-[#F7F5F0]/40 text-[#F7F5F0] px-6 py-4 hover:bg-[#F7F5F0]/10 transition-colors"
                >
                  How it works
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 fade-up" style={{ animationDelay: "150ms" }}>
              <div className="border border-[#F7F5F0]/25 bg-[#1C3326]/40 backdrop-blur-md p-6 space-y-5">
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#F7F5F0]/60">
                    India · Waterbodies at risk
                  </span>
                  <span className="w-2 h-2 bg-[#C85A3C] rounded-full terminal-pulse" />
                </div>
                <div>
                  <div className="font-display font-black text-[#F7F5F0] text-6xl tracking-tighter">
                    31,000<span className="text-[#E8A365]">+</span>
                  </div>
                  <div className="text-sm text-[#F7F5F0]/70 mt-1">lakes under encroachment or pollution stress</div>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#F7F5F0]/15">
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#F7F5F0]/50">avg. loss</div>
                    <div className="font-display font-bold text-[#F7F5F0] text-2xl">-42%</div>
                    <div className="text-[11px] text-[#F7F5F0]/60">surface area since 2000</div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase text-[#F7F5F0]/50">weed cover</div>
                    <div className="font-display font-bold text-[#F7F5F0] text-2xl">+78%</div>
                    <div className="text-[11px] text-[#F7F5F0]/60">avg. eutrophication</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative max-w-7xl mx-auto px-6 lg:px-10 mt-16 flex flex-wrap items-center gap-x-8 gap-y-3 text-[#F7F5F0]/70">
          <span className="font-mono text-[10px] uppercase tracking-widest">Trusted datasets</span>
          <span className="text-sm">Copernicus Sentinel-2</span>
          <span className="text-sm">•</span>
          <span className="text-sm">Sentinel-1 SAR</span>
          <span className="text-sm">•</span>
          <span className="text-sm">NDWI · NDCI · MNDWI</span>
          <span className="text-sm">•</span>
          <span className="text-sm">ISRO Bhuvan tiles</span>
        </div>
      </section>

      {/* HOW IT WORKS — Bento */}
      <section id="how" className="max-w-7xl mx-auto px-6 lg:px-10 py-24">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
          <div className="md:col-span-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// The workflow</span>
            <h2 className="font-display font-black text-4xl md:text-5xl text-[#1C3326] mt-3 tracking-tighter leading-tight">
              Four steps.<br/>Zero remote-sensing<br/>expertise required.
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
          <StepCard step="01" icon={MapPin} title="Search & locate" body="Type any lake name — from Dal to Bellandur. Or drop a pin anywhere on India's map." span="md:col-span-3" />
          <StepCard step="02" icon={ScanLine} title="Trace the boundary" body="We auto-detect the lake outline. Adjust it with our grid-vertex drawing tool if you know better." span="md:col-span-3" />
          <StepCard step="03" icon={Satellite} title="5-year satellite scan" body="Quarterly Sentinel composites analyzed for surface area, NDWI, turbidity and weed coverage." span="md:col-span-3" />
          <StepCard step="04" icon={Sparkles} title="AI action report" body="Claude Sonnet 4.5 turns the numbers into a plain-English diagnosis and a to-do list." span="md:col-span-3" />
        </div>
      </section>

      {/* METRICS BENTO */}
      <section className="bg-[#1C3326] text-[#F7F5F0] py-24">
        <div className="max-w-7xl mx-auto px-6 lg:px-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-14">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#E8A365]">// What we measure</span>
              <h2 className="font-display font-black text-4xl md:text-5xl mt-3 tracking-tighter">
                Four vital signs.<br/>Read from orbit.
              </h2>
            </div>
            <p className="text-lg text-[#F7F5F0]/70 leading-relaxed md:mt-4">
              Every report tells you not just what changed, but why it changed — and which
              five human actions could tilt the trajectory back toward health.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Metric label="Surface area" value="km²" desc="Water body extent from NDWI thresholding" />
            <Metric label="Water quality" value="NDWI · NTU" desc="Turbidity, chlorophyll, salinity proxies" />
            <Metric label="Weed coverage" value="%" desc="Water hyacinth & algal bloom detection" />
            <Metric label="Health verdict" value="0–100" desc="AI-composite score with trend arrow" />
          </div>
        </div>
      </section>

      {/* MISSION */}
      <section id="mission" className="max-w-7xl mx-auto px-6 lg:px-10 py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            <div className="relative border border-[#E3E0D8] bg-[#FFFFFF] p-8 grid-pattern">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#5B7A5D] mb-4">
                // Sample verdict card
              </div>
              <div className="text-xs font-mono text-[#8E9287]">BELLANDUR LAKE · KA</div>
              <div className="font-display font-black text-5xl text-[#C85A3C] mt-2">CRITICAL</div>
              <div className="mt-4 space-y-1 font-mono text-xs">
                <div className="flex justify-between text-[#1C3326]"><span>surface area</span><span>-38%</span></div>
                <div className="flex justify-between text-[#1C3326]"><span>weed coverage</span><span>+61%</span></div>
                <div className="flex justify-between text-[#1C3326]"><span>turbidity</span><span>+44 NTU</span></div>
                <div className="flex justify-between text-[#1C3326]"><span>health score</span><span>21 / 100</span></div>
              </div>
              <div className="mt-6 pt-6 border-t border-[#E3E0D8]">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#5B7A5D] mb-2">
                  // top action
                </div>
                <div className="text-sm text-[#1C3326] leading-relaxed">
                  Redirect Koramangala–Challaghatta valley sewage. 68% of pollutant load originates here.
                </div>
              </div>
            </div>
          </div>
          <div className="lg:col-span-7">
            <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// Why we built this</span>
            <h2 className="font-display font-black text-4xl md:text-5xl text-[#1C3326] mt-3 tracking-tighter leading-tight">
              India loses a lake<br/>every 12 days.
            </h2>
            <p className="mt-6 text-lg text-[#1C3326]/85 leading-relaxed">
              Municipal wards, RWAs, and journalists rarely have access to satellite
              analysts. We fix that. Anyone with a lake name and 60 seconds can
              generate a report powerful enough to sit on a Chief Secretary's desk.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/analyze"
                data-testid="mission-cta-analyze"
                className="inline-flex items-center gap-2 bg-[#1C3326] text-[#F7F5F0] px-6 py-3 hover:bg-[#C85A3C] transition-colors"
              >
                Start with your lake
                <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SHARE STRIP */}
      <section className="border-y border-[#E3E0D8] bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-14 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          <div className="md:col-span-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#5B7A5D]">// After analysis</span>
            <h3 className="font-display font-bold text-3xl text-[#1C3326] mt-2 tracking-tighter">
              Download a PDF. Post it. Tag your ward.
            </h3>
            <p className="text-[#1C3326]/70 mt-3 max-w-xl">
              Every report includes a downloadable PDF and share-ready social cards designed
              to make officials click.
            </p>
          </div>
          <div className="flex items-center gap-3 md:justify-end">
            <div className="border border-[#1C3326] px-4 py-3 flex items-center gap-2 text-sm">
              <FileText className="w-4 h-4" strokeWidth={1.5} /> PDF report
            </div>
            <div className="border border-[#1C3326] px-4 py-3 flex items-center gap-2 text-sm">
              <Share2 className="w-4 h-4" strokeWidth={1.5} /> Social card
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

const StepCard = ({ step, icon: Icon, title, body, span }) => (
  <div className={`${span} border border-[#E3E0D8] bg-white p-8 hover-lift`}>
    <div className="flex items-baseline justify-between">
      <span className="font-mono text-[10px] uppercase tracking-widest text-[#8E9287]">STEP {step}</span>
      <Icon className="w-6 h-6 text-[#5B7A5D]" strokeWidth={1.5} />
    </div>
    <h3 className="font-display font-bold text-2xl text-[#1C3326] mt-6 tracking-tight">{title}</h3>
    <p className="text-[#1C3326]/70 mt-3 leading-relaxed text-[15px]">{body}</p>
  </div>
);

const Metric = ({ label, value, desc }) => (
  <div className="border border-[#F7F5F0]/20 p-6 bg-[#1C3326]/60">
    <div className="font-mono text-[10px] uppercase tracking-widest text-[#E8A365]">{label}</div>
    <div className="font-display font-black text-3xl mt-4 tracking-tighter">{value}</div>
    <div className="text-sm text-[#F7F5F0]/70 mt-3 leading-relaxed">{desc}</div>
  </div>
);
