/**
 * ReportPreview — Step 5 full-screen preview of the lake health report.
 * Shows both pages scrollably with a sticky download bar.
 */
import React, { useRef, useState, useCallback } from 'react';
import { useLakeStore } from '../../store/useLakeStore';
import { ReportPage1, ReportPage2, type ReportContentProps } from './ReportPages';
import { generatePDF } from './LakeReport';

const ReportPreview: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const {
    selectedLake, metrics, insights, bathymetry,
    waterHistory, terrainData, eagerTiles, tileLayers,
  } = useLakeStore();

  const reportRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);

  const s2Date = eagerTiles['truecolor']?.date ?? tileLayers?.['truecolor']?.date ?? null;

  const handleDownload = useCallback(async () => {
    if (!reportRef.current || !metrics || !insights) return;
    setGenerating(true);
    try {
      const filename = `${(selectedLake?.name ?? 'lake').replace(/\s+/g, '_')}_report_${new Date().toISOString().slice(0, 10)}.pdf`;
      await generatePDF(reportRef.current, filename);
    } finally {
      setGenerating(false);
    }
  }, [metrics, insights, selectedLake]);

  if (!metrics || !insights || !selectedLake) return null;

  const props: ReportContentProps = {
    lakeName: selectedLake.name,
    metrics,
    insights,
    bathymetry: bathymetry ?? null,
    waterHistory: waterHistory ?? null,
    terrain: terrainData ?? null,
    s2Date,
  };

  return (
    <div className="flex flex-col h-full bg-slate-950">

      {/* Sticky top bar */}
      <div className="flex-shrink-0 flex items-center justify-between px-5 py-3 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-xs text-slate-400 hover:text-sky-400 transition-colors flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-sky-500/10 border border-transparent hover:border-sky-500/20"
          >
            ← View Results
          </button>
          <div className="h-4 w-px bg-slate-700" />
          <div>
            <span className="text-sm font-semibold text-white">{selectedLake.name}</span>
            <span className="text-xs text-slate-500 ml-2">Lake Health Report · 2 pages</span>
          </div>
        </div>

        <button
          onClick={handleDownload}
          disabled={generating}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all shadow-lg ${
            generating
              ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
              : 'bg-sky-600 hover:bg-sky-500 text-white shadow-sky-500/25 hover:shadow-sky-500/40'
          }`}
        >
          {generating ? (
            <>
              <span className="animate-spin inline-block w-4 h-4">⟳</span>
              Generating PDF...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
                <path d="M8 2v8m0 0L5 7m3 3l3-3M2 13h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Download PDF
            </>
          )}
        </button>
      </div>

      {/* Scrollable preview */}
      <div className="flex-1 overflow-y-auto bg-slate-800/40 py-8 px-4">
        <div className="max-w-[860px] mx-auto">

          {/* Page label */}
          <div className="flex items-center gap-3 text-xs text-slate-500 mb-4">
            <div className="h-px flex-1 bg-slate-700" />
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
              Page 1 of 2 — Current State & AI Insights
            </span>
            <div className="h-px flex-1 bg-slate-700" />
          </div>

          {/* Both pages in one scrollable container (also the capture target) */}
          <div ref={reportRef} className="shadow-2xl rounded-xl overflow-hidden ring-1 ring-slate-700/50">
            <div className="report-page">
              <ReportPage1 {...props} />
            </div>

            {/* Page divider */}
            <div className="flex items-center gap-3 text-xs text-slate-500 px-4 py-3 bg-slate-800/60">
              <div className="h-px flex-1 bg-slate-700" />
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Page 2 of 2 — Historical Analysis & Bathymetry
              </span>
              <div className="h-px flex-1 bg-slate-700" />
            </div>

            <div className="report-page">
              <ReportPage2 {...props} />
            </div>
          </div>

          <div className="text-center text-xs text-slate-600 py-5">
            Preview at screen resolution · PDF exports at 2× scale for crisp print quality
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportPreview;
