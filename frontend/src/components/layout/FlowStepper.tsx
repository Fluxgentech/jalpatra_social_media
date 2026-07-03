import React from 'react';

export type AppStep = 'locate' | 'boundary' | 'processing' | 'results' | 'report';

interface Step {
  id: AppStep;
  number: number;
  label: string;
  shortLabel: string;
}

const STEPS: Step[] = [
  { id: 'locate',     number: 1, label: 'Find Location',  shortLabel: 'Locate'     },
  { id: 'boundary',   number: 2, label: 'Draw Boundary',  shortLabel: 'Boundary'   },
  { id: 'processing', number: 3, label: 'Processing',     shortLabel: 'Processing' },
  { id: 'results',    number: 4, label: 'View Results',   shortLabel: 'Results'    },
  { id: 'report',     number: 5, label: 'Download Report', shortLabel: 'Report'    },
];

interface FlowStepperProps {
  currentStep: AppStep;
  onReset?: () => void;
  onStepClick?: (step: AppStep) => void;
  maxReachedStep?: AppStep;
}

const FlowStepper: React.FC<FlowStepperProps> = ({ currentStep, onReset, onStepClick, maxReachedStep }) => {
  const currentIndex = STEPS.findIndex((s) => s.id === currentStep);
  const maxReachedIndex = maxReachedStep ? STEPS.findIndex((s) => s.id === maxReachedStep) : currentIndex;

  return (
    <div className="relative flex items-center justify-center px-6 py-3 bg-slate-900/80 backdrop-blur border-b border-slate-800">
      {/* Reset button — visible on steps 2, 3, 4 */}
      {currentStep !== 'locate' && onReset && (
        <button
          onClick={onReset}
          className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-400 transition-colors px-2 py-1 rounded-lg hover:bg-red-500/10 border border-transparent hover:border-red-500/20"
          title="Start over"
        >
          ↺ <span className="hidden sm:inline">New Search</span>
        </button>
      )}
      {/* Background glow for active step */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-sky-500/50 to-transparent"
          style={{ opacity: currentStep === 'results' ? 1 : 0.4 }}
        />
      </div>

      <div className="flex items-center gap-0 w-full max-w-2xl">
        {STEPS.map((step, idx) => {
          const isCompleted = idx < currentIndex;
          const isActive = idx === currentIndex;
          const isPending = idx > currentIndex;
          const isReachable = idx <= maxReachedIndex && onStepClick;

          return (
            <React.Fragment key={step.id}>
              {/* Step node */}
              <div className="flex flex-col items-center gap-1 flex-shrink-0">
                {/* Circle */}
                <div
                  onClick={() => isReachable && onStepClick(step.id)}
                  className={`relative flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold transition-all duration-500 ${
                    isReachable && !isActive ? 'cursor-pointer hover:scale-110' : ''
                  } ${
                    isCompleted
                      ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                      : isActive
                      ? 'bg-sky-500 text-white shadow-lg shadow-sky-500/40 ring-2 ring-sky-400/30 ring-offset-1 ring-offset-slate-900'
                      : 'bg-slate-800 text-slate-500 border border-slate-700'
                  }`}
                >
                  {isCompleted ? (
                    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
                      <path d="M3 8l3.5 3.5L13 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <span className="text-xs">{step.number}</span>
                  )}
                  {isActive && (
                    <span className="absolute inset-0 rounded-full animate-ping bg-sky-400/20" />
                  )}
                </div>

                {/* Label */}
                <span
                  onClick={() => isReachable && onStepClick(step.id)}
                  className={`text-[10px] font-medium leading-none hidden sm:block whitespace-nowrap transition-colors duration-300 ${
                    isReachable && !isActive ? 'cursor-pointer' : ''
                  } ${
                    isCompleted ? 'text-emerald-400' : isActive ? 'text-sky-400' : isPending ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {step.shortLabel}
                </span>
              </div>

              {/* Connector line (between steps) */}
              {idx < STEPS.length - 1 && (
                <div className="flex-1 flex items-center mx-1 mb-4">
                  <div className="relative h-px w-full bg-slate-700 overflow-hidden rounded-full">
                    <div
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-700 ease-out"
                      style={{
                        width: isCompleted ? '100%' : isActive ? '50%' : '0%',
                        opacity: isCompleted ? 1 : isActive ? 0.6 : 0,
                      }}
                    />
                  </div>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step description — right side */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2 hidden lg:flex items-center gap-2">
        <span className="text-xs text-slate-500">Step {currentIndex + 1} of {STEPS.length}</span>
        <div className="h-4 w-px bg-slate-700" />
        <span className="text-xs text-slate-400 font-medium">
          {STEPS[currentIndex]?.label}
        </span>
      </div>
    </div>
  );
};

export default FlowStepper;
