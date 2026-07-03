import React from 'react';
import { useLakeStore } from '../../store/useLakeStore';

const DateSelector: React.FC = () => {
  const { availableDates, selectedDate, timeSeries, setSelectedDate, loading, status } = useLakeStore();

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
  };

  // Find cloud cover for the selected date from the time series
  const selectedTs = timeSeries.find((t) => t.date === selectedDate);

  // Don't show "no dates" while still loading
  if (availableDates.length === 0) {
    if (loading || status === 'idle') return null;
    return (
      <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 text-slate-400 text-sm text-center">
        No satellite dates available.
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          Satellite Date
        </h2>
        <span className="text-xs text-slate-500">
          {availableDates.length} passes available
        </span>
      </div>
      <div className="flex items-center gap-3">
        <select
          value={selectedDate ?? ''}
          onChange={(e) => handleDateChange(e.target.value)}
          className="flex-1 bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
        >
          {availableDates.map((date) => (
            <option key={date} value={date}>
              {date}
            </option>
          ))}
        </select>
        {selectedTs?.cloud_cover !== undefined && (
          <div
            className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border ${
              selectedTs.cloud_cover <= 20
                ? 'bg-green-500/10 border-green-500/30 text-green-400'
                : selectedTs.cloud_cover <= 50
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}
          >
            <span>&#9729;</span>
            <span>{selectedTs.cloud_cover.toFixed(0)}% cloud</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default DateSelector;
