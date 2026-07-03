/**
 * LakeReport — small "Download Report" button for the results sidebar.
 * Renders hidden report pages off-screen and captures them as PDF.
 */
import React, { useRef, useState, useCallback } from 'react';
import { useLakeStore } from '../../store/useLakeStore';
import { ReportPage1, ReportPage2, type ReportContentProps } from './ReportPages';

export async function generatePDF(
  container: HTMLElement,
  filename: string,
): Promise<void> {
  const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);
  const pages = container.querySelectorAll<HTMLElement>('.report-page');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const A4_W = 210, A4_H = 297;

  for (let i = 0; i < pages.length; i++) {
    const canvas = await html2canvas(pages[i], {
      scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false,
    });
    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const ratio = canvas.height / canvas.width;
    const imgH = Math.min(A4_W * ratio, A4_H);
    const imgW = imgH / ratio;
    if (i > 0) pdf.addPage();
    pdf.addImage(imgData, 'JPEG', (A4_W - imgW) / 2, 0, imgW, imgH);
  }
  pdf.save(filename);
}

const LakeReport: React.FC = () => {
  const { selectedLake, metrics, insights, bathymetry, waterHistory, terrainData, eagerTiles, tileLayers } = useLakeStore();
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
    <>
      <button
        onClick={handleDownload}
        disabled={generating}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
          generating
            ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
            : 'bg-sky-600 hover:bg-sky-500 text-white shadow shadow-sky-500/20'
        }`}
      >
        {generating ? (
          <><span className="animate-spin inline-block">⟳</span> Generating...</>
        ) : (
          <><svg className="w-3 h-3" viewBox="0 0 16 16" fill="none"><path d="M8 2v8m0 0L5 7m3 3l3-3M2 13h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg> Report</>
        )}
      </button>

      {/* Hidden capture target */}
      <div ref={reportRef} style={{ position: 'fixed', top: 0, left: '-9999px', zIndex: -1, pointerEvents: 'none' }}>
        <div className="report-page"><ReportPage1 {...props} /></div>
        <div className="report-page"><ReportPage2 {...props} /></div>
      </div>
    </>
  );
};

export default LakeReport;
