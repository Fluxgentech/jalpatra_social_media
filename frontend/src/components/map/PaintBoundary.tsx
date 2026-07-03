/**
 * PaintBoundary — grid-paint overlay for manual lake boundary selection.
 *
 * Renders a semi-transparent canvas grid over the map. User paints cells
 * by clicking/dragging. "Confirm" converts painted cells to a GeoJSON polygon.
 */
import React, { useRef, useEffect, useCallback, useState } from 'react';
import { useMap } from 'react-leaflet';

const GRID_COLS = 80;
const GRID_ROWS = 80;

interface PaintBoundaryProps {
  onConfirm: (geojson: object) => void;
  onCancel: () => void;
  initialGeojson?: object | null;  // pre-fill grid from existing boundary
}

function cellsToGeojson(
  painted: Set<number>,
  cols: number,
  rows: number,
  bounds: { getSouth(): number; getNorth(): number; getWest(): number; getEast(): number }
): object {
  const minLat = bounds.getSouth();
  const maxLat = bounds.getNorth();
  const minLon = bounds.getWest();
  const maxLon = bounds.getEast();
  const cellW = (maxLon - minLon) / cols;
  const cellH = (maxLat - minLat) / rows;

  if (painted.size === 0) return { type: 'FeatureCollection', features: [] };

  type Seg = [[number, number], [number, number]];
  const edges: Seg[] = [];

  function isPainted(col: number, row: number) {
    if (col < 0 || col >= cols || row < 0 || row >= rows) return false;
    return painted.has(row * cols + col);
  }

  painted.forEach((cellIdx) => {
    const col = cellIdx % cols;
    const row = Math.floor(cellIdx / cols);
    const x0 = minLon + col * cellW;
    const x1 = x0 + cellW;
    const y1 = maxLat - row * cellH;
    const y0 = y1 - cellH;
    if (!isPainted(col, row - 1)) edges.push([[x0, y1], [x1, y1]]);
    if (!isPainted(col, row + 1)) edges.push([[x1, y0], [x0, y0]]);
    if (!isPainted(col - 1, row)) edges.push([[x0, y0], [x0, y1]]);
    if (!isPainted(col + 1, row)) edges.push([[x1, y1], [x1, y0]]);
  });

  const ring = chainEdges(edges);
  return {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: { source: 'paint' },
      geometry: { type: 'Polygon', coordinates: [ring] },
    }],
  };
}

function chainEdges(edges: [[number, number], [number, number]][]): [number, number][] {
  if (edges.length === 0) return [];
  const remaining = new Set(edges.map((_, i) => i));
  const ring: [number, number][] = [];
  const first = edges[0];
  remaining.delete(0);
  ring.push(first[0], first[1]);
  const EPS = 1e-9;
  function eq(a: [number, number], b: [number, number]) {
    return Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS;
  }
  let head = first[1];
  let iter = 0;
  while (remaining.size > 0 && iter < edges.length * 2) {
    iter++;
    let found = false;
    for (const i of remaining) {
      if (eq(edges[i][0], head)) {
        head = edges[i][1];
        ring.push(head);
        remaining.delete(i);
        found = true;
        break;
      }
    }
    if (!found) break;
  }
  if (!eq(ring[0], ring[ring.length - 1])) ring.push(ring[0]);
  return ring;
}

/** Convert a GeoJSON polygon ring (lon/lat) to painted grid cell indices given map bounds. */
function geojsonRingToCells(
  ring: [number, number][],
  cols: number,
  rows: number,
  bounds: { getSouth(): number; getNorth(): number; getWest(): number; getEast(): number }
): Set<number> {
  const minLat = bounds.getSouth();
  const maxLat = bounds.getNorth();
  const minLon = bounds.getWest();
  const maxLon = bounds.getEast();
  const cellW = (maxLon - minLon) / cols;
  const cellH = (maxLat - minLat) / rows;

  // Ray-casting point-in-polygon for cell centres
  function pointInRing(px: number, py: number): boolean {
    let inside = false;
    const n = ring.length;
    let j = n - 1;
    for (let i = 0; i < n; i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)) {
        inside = !inside;
      }
      j = i;
    }
    return inside;
  }

  const cells = new Set<number>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = minLon + (c + 0.5) * cellW;
      const cy = maxLat - (r + 0.5) * cellH;
      if (pointInRing(cx, cy)) cells.add(r * cols + c);
    }
  }
  return cells;
}

const PaintBoundary: React.FC<PaintBoundaryProps> = ({ onConfirm, onCancel, initialGeojson }) => {
  const map = useMap();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintedRef = useRef<Set<number>>(new Set());
  const isPainting = useRef(false);
  const eraseMode = useRef(false);
  const [cellCount, setCellCount] = useState(0);
  const [eraseModeUI, setEraseModeUI] = useState(false);
  const eraseModeUIRef = useRef(false);

  const getMapSize = useCallback(() => {
    const size = map.getSize();
    return { width: size.x, height: size.y };
  }, [map]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = getMapSize();
    const cellW = width / GRID_COLS;
    const cellH = height / GRID_ROWS;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(14, 165, 233, 0.35)';
    paintedRef.current.forEach((idx) => {
      const col = idx % GRID_COLS;
      const row = Math.floor(idx / GRID_COLS);
      ctx.fillRect(col * cellW, row * cellH, cellW, cellH);
    });

    ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
    ctx.lineWidth = 0.5;
    for (let c = 0; c <= GRID_COLS; c++) {
      ctx.beginPath(); ctx.moveTo(c * cellW, 0); ctx.lineTo(c * cellW, height); ctx.stroke();
    }
    for (let r = 0; r <= GRID_ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * cellH); ctx.lineTo(width, r * cellH); ctx.stroke();
    }

    if (paintedRef.current.size > 0) {
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.9)';
      ctx.lineWidth = 2;
      paintedRef.current.forEach((idx) => {
        const col = idx % GRID_COLS;
        const row = Math.floor(idx / GRID_COLS);
        const x = col * cellW, y = row * cellH;
        const neighbors: [number, number, number, number, number, number][] = [
          [col, row - 1, x, y, x + cellW, y],
          [col, row + 1, x, y + cellH, x + cellW, y + cellH],
          [col - 1, row, x, y, x, y + cellH],
          [col + 1, row, x + cellW, y, x + cellW, y + cellH],
        ];
        neighbors.forEach(([nc, nr, x1, y1, x2, y2]) => {
          const nidx = nr * GRID_COLS + nc;
          const has = nc >= 0 && nc < GRID_COLS && nr >= 0 && nr < GRID_ROWS && paintedRef.current.has(nidx);
          if (!has) {
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          }
        });
      });
    }
  }, [getMapSize]);

  const getCell = useCallback((e: MouseEvent): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const { width, height } = getMapSize();
    const col = Math.floor(((e.clientX - rect.left) / width) * GRID_COLS);
    const row = Math.floor(((e.clientY - rect.top) / height) * GRID_ROWS);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return row * GRID_COLS + col;
  }, [getMapSize]);

  const paintCell = useCallback((e: MouseEvent) => {
    const cell = getCell(e);
    if (cell === null) return;
    const prev = paintedRef.current.size;
    if (eraseMode.current) paintedRef.current.delete(cell);
    else paintedRef.current.add(cell);
    if (paintedRef.current.size !== prev) {
      setCellCount(paintedRef.current.size);
      draw();
    }
  }, [getCell, draw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    map.dragging.disable();
    map.scrollWheelZoom.disable();
    map.doubleClickZoom.disable();
    const { width, height } = getMapSize();
    canvas.width = width;
    canvas.height = height;

    // Pre-fill from initialGeojson if provided
    if (initialGeojson) {
      const features = (initialGeojson as any).features;
      const ring: [number, number][] | undefined =
        features?.[0]?.geometry?.coordinates?.[0];
      if (ring && ring.length >= 3) {
        const cells = geojsonRingToCells(ring, GRID_COLS, GRID_ROWS, map.getBounds());
        cells.forEach((c) => paintedRef.current.add(c));
        setCellCount(paintedRef.current.size);
      }
    }

    draw();

    const onDown = (e: MouseEvent) => { isPainting.current = true; eraseMode.current = eraseModeUIRef.current; paintCell(e); };
    const onMove = (e: MouseEvent) => { if (isPainting.current) paintCell(e); };
    const onUp = () => { isPainting.current = false; };
    const onContext = (e: Event) => e.preventDefault();
    canvas.addEventListener('mousedown', onDown);
    canvas.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('contextmenu', onContext);
    return () => {
      canvas.removeEventListener('mousedown', onDown);
      canvas.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('contextmenu', onContext);
      map.dragging.enable();
      map.scrollWheelZoom.enable();
      map.doubleClickZoom.enable();
    };
  }, [map, draw, paintCell, getMapSize, initialGeojson]);

  // Keep ref in sync so the mousedown closure always reads the latest value
  useEffect(() => { eraseModeUIRef.current = eraseModeUI; }, [eraseModeUI]);

  const handleFloodFill = useCallback(() => {
    if (paintedRef.current.size === 0) return;

    // Find bounding box of painted cells
    let minRow = GRID_ROWS, maxRow = 0, minCol = GRID_COLS, maxCol = 0;
    paintedRef.current.forEach((idx) => {
      const row = Math.floor(idx / GRID_COLS);
      const col = idx % GRID_COLS;
      if (row < minRow) minRow = row;
      if (row > maxRow) maxRow = row;
      if (col < minCol) minCol = col;
      if (col > maxCol) maxCol = col;
    });

    // Find an interior seed: scan rows near the centre.
    // For each row, collect all unpainted "runs" between painted cells.
    // A run that has painted cells on BOTH its left and right is interior.
    const centerRow = Math.round((minRow + maxRow) / 2);
    let seedIdx = -1;

    for (let dr = 0; dr <= Math.ceil((maxRow - minRow) / 2) && seedIdx === -1; dr++) {
      for (const row of (dr === 0 ? [centerRow] : [centerRow - dr, centerRow + dr])) {
        if (row < 0 || row >= GRID_ROWS) continue;

        // Collect painted col indices in this row
        const paintedCols: number[] = [];
        for (let col = minCol; col <= maxCol; col++) {
          if (paintedRef.current.has(row * GRID_COLS + col)) paintedCols.push(col);
        }
        if (paintedCols.length < 2) continue;

        // Any col between first and last painted col that is itself unpainted is interior
        const firstPainted = paintedCols[0];
        const lastPainted = paintedCols[paintedCols.length - 1];
        for (let col = firstPainted + 1; col < lastPainted; col++) {
          const idx = row * GRID_COLS + col;
          if (!paintedRef.current.has(idx)) { seedIdx = idx; break; }
        }
        if (seedIdx !== -1) break;
      }
    }

    if (seedIdx === -1) return; // boundary not closed enough to find interior

    // BFS flood fill from interior seed — walls are painted cells
    const filled = new Set<number>();
    const queue = [seedIdx];
    filled.add(seedIdx);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const row = Math.floor(curr / GRID_COLS);
      const col = curr % GRID_COLS;
      for (const [nr, nc] of [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]]) {
        if (nr < 0 || nr >= GRID_ROWS || nc < 0 || nc >= GRID_COLS) continue;
        const nidx = nr * GRID_COLS + nc;
        if (filled.has(nidx) || paintedRef.current.has(nidx)) continue;
        filled.add(nidx);
        queue.push(nidx);
      }
    }

    // Safety guard: if fill covers more than half the grid, the boundary wasn't closed
    if (filled.size >= (GRID_ROWS * GRID_COLS) / 2) return;

    filled.forEach((idx) => paintedRef.current.add(idx));
    setCellCount(paintedRef.current.size);
    draw();
  }, [draw]);

  const handleConfirm = () => {
    if (paintedRef.current.size === 0) return;
    onConfirm(cellsToGeojson(paintedRef.current, GRID_COLS, GRID_ROWS, map.getBounds()));
  };

  const handleClear = () => {
    paintedRef.current.clear();
    setCellCount(0);
    draw();
  };

  const { width, height } = getMapSize();

  return (
    <>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ position: 'absolute', top: 0, left: 0, zIndex: 1200, cursor: 'crosshair', touchAction: 'none' }}
      />
      <div
        style={{ zIndex: 1300 }}
        className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-slate-900/95 backdrop-blur border border-slate-600 rounded-xl px-4 py-2 shadow-xl"
      >
        <span className="text-xs text-slate-400 mr-1">Left-click to {eraseModeUI ? 'erase cells' : 'paint cells'}</span>
        <span className="text-xs text-sky-400 font-semibold w-16 text-right">{cellCount} cells</span>
        <button
          onClick={() => setEraseModeUI((v) => !v)}
          className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${
            eraseModeUI
              ? 'bg-red-600 text-white border-red-500 shadow shadow-red-500/30'
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600 border-slate-600'
          }`}
          title="Toggle erase mode"
        >
          {eraseModeUI ? '✕ Erasing' : '⌫ Erase'}
        </button>
        <button
          onClick={handleFloodFill}
          disabled={cellCount === 0}
          className="text-xs px-3 py-1.5 rounded-lg bg-violet-700 text-white hover:bg-violet-600 disabled:opacity-40 border border-violet-600 transition-all"
          title="Flood fill inside painted boundary"
        >
          Fill Inside
        </button>
        <button onClick={handleClear} className="text-xs px-3 py-1.5 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 border border-slate-600 transition-all">Clear</button>
        <button onClick={onCancel} className="text-xs px-3 py-1.5 rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 border border-slate-600 transition-all">Cancel</button>
        <button
          onClick={handleConfirm}
          disabled={cellCount === 0}
          className="text-xs px-4 py-1.5 rounded-lg bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed border border-sky-500 transition-all font-semibold shadow shadow-sky-500/30"
        >
          Confirm Selection
        </button>
      </div>
    </>
  );
};

export default PaintBoundary;
