import React from "react";

export const Footer = () => (
  <footer data-testid="site-footer" className="mt-20 border-t border-[#E3E0D8] bg-[#F7F5F0]">
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
      <div>
        <div className="font-display font-black text-2xl text-[#1C3326] tracking-tighter">JAL·PATRA</div>
        <p className="font-mono text-xs uppercase tracking-widest text-[#8E9287] mt-1">
          Lake Intelligence · India
        </p>
        <p className="text-sm text-[#5B7A5D] mt-4 leading-relaxed max-w-xs">
          Satellite-driven diagnostics for every lake across India. Because you can't save what you can't see.
        </p>
      </div>
      <div>
        <div className="font-mono text-xs uppercase tracking-widest text-[#8E9287] mb-3">Data sources</div>
        <ul className="space-y-2 text-sm text-[#1C3326]">
          <li>Sentinel-2 L2A · Copernicus</li>
          <li>Sentinel-1 SAR</li>
          <li>NDWI · Turbidity indices</li>
          <li>Claude Sonnet 4.5 · Insight engine</li>
        </ul>
      </div>
      <div>
        <div className="font-mono text-xs uppercase tracking-widest text-[#8E9287] mb-3">Act now</div>
        <p className="text-sm text-[#1C3326] leading-relaxed">
          Every insight generated on this platform is public knowledge.
          Share your lake's report on WhatsApp, Instagram or with your municipal ward.
        </p>
      </div>
    </div>
    <div className="border-t border-[#E3E0D8] py-4">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col md:flex-row items-center justify-between gap-2">
        <span className="font-mono text-xs text-[#8E9287]">© {new Date().getFullYear()} JAL·PATRA · Open lake diagnostics</span>
        <span className="font-mono text-xs text-[#8E9287]">Built for India's 500,000+ waterbodies</span>
      </div>
    </div>
  </footer>
);
