import React from 'react';
import { useLakeStore } from '../../store/useLakeStore';
import LakeSearch from '../search/LakeSearch';

const Header: React.FC<{ onOpenSlides?: () => void }> = ({ onOpenSlides }) => {
  const { demoMode, setDemoMode } = useLakeStore();

  const handleDemoToggle = () => {
    setDemoMode(!demoMode);
  };

  return (
    <header className="bg-slate-900/95 backdrop-blur border-b border-slate-700/50 px-4 py-3 flex items-center gap-4 flex-wrap sticky top-0 z-[1000]">
      {/* Logo / Brand */}
      <div className="flex items-center gap-3 flex-shrink-0">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-500/30">
          <span className="text-sky-400 text-lg font-bold">W</span>
        </div>
        <div>
          <h1 className="text-base font-bold text-white leading-tight">
            <span className="text-sky-400">WRI</span> Lake Intelligence
          </h1>
          <p className="text-xs text-slate-400 leading-tight">Satellite Water Monitoring Platform</p>
        </div>
      </div>

      {/* Separator */}
      <div className="h-8 w-px bg-slate-700 hidden md:block" />

      {/* Search */}
      <LakeSearch />

      {/* Spacer */}
      <div className="flex-1" />

      {/* Slides button */}
      {onOpenSlides && (
        <button
          onClick={onOpenSlides}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 hover:bg-violet-500/25 transition-colors font-medium"
        >
          📊 Slides
        </button>
      )}

      {/* Demo mode toggle */}
      <div className="flex items-center gap-2">
        {demoMode && (
          <span className="demo-badge text-xs bg-sky-500/20 text-sky-400 px-2 py-1 rounded-full border border-sky-500/30 font-medium">
            DEMO MODE
          </span>
        )}
        <span className="text-xs text-slate-400">Demo</span>
        <button
          onClick={handleDemoToggle}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${
            demoMode ? 'bg-sky-500' : 'bg-slate-600'
          }`}
          aria-label="Toggle demo mode"
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform ${
              demoMode ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </header>
  );
};

export default Header;
