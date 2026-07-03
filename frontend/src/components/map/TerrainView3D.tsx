/**
 * TerrainView3D — clean maps3d.io-style 3D lake viewer.
 *
 * Approach:
 *   1. DEM elevation grid = real terrain (land, roads, buildings via satellite texture)
 *   2. Where GLOBathy depth > 0 → replace DEM with (water_surface_elevation − depth)
 *   3. ESRI World Imagery tiles fetched in-browser → draped as texture
 *   4. Flat transparent blue water plane at water_surface_elevation over lake cells
 *   5. Extruded brown block base
 */

import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { TerrainData, WaterHistoryData } from '../../types';

// Scene constants
const S = 10;             // scene width/depth in world units
const BASE_H = 1.0;      // brown base extrusion height

// ─────────────────────────────────────────────────────────────────────────────
// Satellite texture — single ESRI World Imagery export (no tile compositing)
// ─────────────────────────────────────────────────────────────────────────────
function useSatelliteTexture(
  minLon: number, minLat: number, maxLon: number, maxLat: number,
) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const key = `${minLon},${minLat},${maxLon},${maxLat}`;

  useEffect(() => {
    let dead = false;
    const url =
      `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export` +
      `?bbox=${minLon},${minLat},${maxLon},${maxLat}` +
      `&bboxSR=4326&imageSR=4326&size=1024,1024&format=png&f=image`;

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      url,
      (t) => {
        if (dead) return;
        t.colorSpace = THREE.SRGBColorSpace;
        t.needsUpdate = true;
        setTex(t);
      },
      undefined,
      (err) => console.warn('[TerrainView3D] texture load error:', err),
    );

    return () => { dead = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return tex;
}

// ─────────────────────────────────────────────────────────────────────────────
// Depth tooltip on hover
// ─────────────────────────────────────────────────────────────────────────────
interface Tip { screenX: number; screenY: number; depth: number }

function DepthProbe({ meshRef, depthAt, rows, cols, xzArr, onTip }: {
  meshRef: React.RefObject<THREE.Mesh | null>;
  depthAt: (r: number, c: number) => number;
  rows: number; cols: number;
  xzArr: Float32Array;
  onTip: (t: Tip | null) => void;
}) {
  const { camera, gl } = useThree();
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(-99, -99), []);
  const active = useRef(false);

  useEffect(() => {
    const el = gl.domElement;
    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    };
    const onLeave = () => { ndc.set(-99, -99); onTip(null); active.current = false; };
    el.addEventListener('mousemove', onMove);
    el.addEventListener('mouseleave', onLeave);
    return () => { el.removeEventListener('mousemove', onMove); el.removeEventListener('mouseleave', onLeave); };
  }, [gl, ndc, onTip]);

  useFrame(() => {
    if (!meshRef.current) return;
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObject(meshRef.current);
    if (!hits.length) { if (active.current) { onTip(null); active.current = false; } return; }

    const pt = hits[0].point;
    // Map hit point back to grid row/col
    const dx = cols > 1 ? xzArr[2] - xzArr[0] : 1;
    const dz = rows > 1 ? xzArr[cols * 2 + 1] - xzArr[1] : 1;
    const c = Math.round((pt.x - xzArr[0]) / (dx || 1));
    const r = Math.round((pt.z - xzArr[1]) / (dz || 1));
    const cc = Math.max(0, Math.min(cols - 1, c));
    const rr = Math.max(0, Math.min(rows - 1, r));
    const d = depthAt(rr, cc);
    if (d <= 0) { if (active.current) { onTip(null); active.current = false; } return; }

    const rect = gl.domElement.getBoundingClientRect();
    active.current = true;
    onTip({
      screenX: ((ndc.x + 1) / 2) * rect.width + rect.left,
      screenY: ((-ndc.y + 1) / 2) * rect.height + rect.top,
      depth: d,
    });
  });
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Point-in-polygon (ray casting) for GeoJSON boundary clipping
// Works with GeoJSON Polygon or MultiPolygon geometries.
// ─────────────────────────────────────────────────────────────────────────────
function pointInGeoJSON(lon: number, lat: number, geojson: object | null): boolean {
  if (!geojson) return true; // no boundary → unconstrained
  const gj = geojson as { type?: string; geometry?: { type?: string; coordinates?: unknown }; features?: { geometry?: { type?: string; coordinates?: unknown } }[] };

  let rings: number[][][] = [];

  const extractRings = (type?: string, coords?: unknown) => {
    if (type === 'Polygon') {
      rings = rings.concat(coords as number[][][]);
    } else if (type === 'MultiPolygon') {
      for (const poly of (coords as number[][][][])) rings = rings.concat(poly);
    }
  };

  if (gj.type === 'FeatureCollection' && gj.features) {
    for (const f of gj.features) extractRings(f.geometry?.type, f.geometry?.coordinates);
  } else if (gj.type === 'Feature') {
    extractRings(gj.geometry?.type, gj.geometry?.coordinates);
  } else {
    extractRings(gj.type, (gj as { coordinates?: unknown }).coordinates);
  }

  if (rings.length === 0) return true;

  // Test against outer ring of each polygon (ignore holes for simplicity)
  for (let ri = 0; ri < rings.length; ri += 1) {
    const ring = rings[ri];
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      if (((yi > lat) !== (yj > lat)) && (lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi))
        inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3D Scene content
// ─────────────────────────────────────────────────────────────────────────────
function Scene({ terrain, waterFraction, lakeGeojson, onTip }: {
  terrain: TerrainData;
  waterFraction: number;
  lakeGeojson: object | null;
  onTip: (t: Tip | null) => void;
}) {
  const {
    elevation_grid, globathy_grid, x_coords, y_coords,
    water_surface_elevation, max_depth_m,
  } = terrain;

  const rows = elevation_grid.length;
  const cols = elevation_grid[0]?.length ?? 0;
  if (!rows || !cols) return null;

  const WSE = water_surface_elevation; // water surface elevation (m ASL)
  const maxD = Math.max(max_depth_m || 1, 1);

  // Aspect ratio for correct proportions
  const cLat = (y_coords[0] + y_coords[y_coords.length - 1]) / 2;
  const latM = Math.abs(y_coords[y_coords.length - 1] - y_coords[0]) * 110540;
  const lonM = Math.abs(x_coords[x_coords.length - 1] - x_coords[0]) * 111320 * Math.cos(cLat * Math.PI / 180);
  const aspect = lonM / (latM || 1);

  // ── Lake mask: BFS flood-fill from GLOBathy seeds ──
  // Expands to neighbors where elevation_grid ≤ WSE and inside the boundary polygon.
  const lakeSet = useMemo(() => {
    const seeds = new Set<number>();
    if (globathy_grid) {
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++)
          if ((globathy_grid[r]?.[c] ?? 0) > 0) seeds.add(r * cols + c);
    }
    if (seeds.size === 0) return seeds;

    const cellLon = (c: number) => x_coords[0] + (c / (cols - 1)) * (x_coords[x_coords.length - 1] - x_coords[0]);
    const cellLat = (r: number) => y_coords[0] + (r / (rows - 1)) * (y_coords[y_coords.length - 1] - y_coords[0]);

    const wet = new Set<number>(seeds);
    const queue = Array.from(seeds);
    let head = 0;
    while (head < queue.length) {
      const idx = queue[head++];
      const r = Math.floor(idx / cols), c = idx % cols;
      for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]] as [number,number][]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const ni = nr * cols + nc;
        if (wet.has(ni)) continue;
        if ((elevation_grid[nr]?.[nc] ?? Infinity) > WSE) continue;
        if (!pointInGeoJSON(cellLon(nc), cellLat(nr), lakeGeojson)) continue;
        wet.add(ni);
        queue.push(ni);
      }
    }
    return wet;
  }, [globathy_grid, elevation_grid, WSE, rows, cols, x_coords, y_coords, lakeGeojson]);

  // ── Interpolate bathymetry for lake cells missing GLOBathy data ──
  //
  // Strategy: two-signal blend
  //   1. IDW from known GLOBathy seed cells  → captures the measured bowl shape
  //   2. Distance-to-shoreline taper         → forces depth → 0 at the water edge
  //
  // The taper is computed via BFS distance from the shoreline inward.
  // Final depth = IDW_depth × taper(0 at shore → 1 at deepest interior)
  // This ensures the interpolated surface meets the terrain at WSE with zero depth.
  const interpDepthGrid = useMemo(() => {
    if (!globathy_grid || lakeSet.size === 0) return null;

    // Collect known GLOBathy seed points: {r, c, depth}
    const seeds: { r: number; c: number; depth: number }[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const d = globathy_grid[r]?.[c] ?? 0;
        if (d > 0) seeds.push({ r, c, depth: d });
      }
    if (seeds.length === 0) return null;

    // BFS distance from the shoreline (cells in lakeSet that have a non-lake neighbor)
    // dist=0 at shoreline, increases inward.
    const distFromShore = new Float32Array(rows * cols).fill(-1);
    const shoreQueue: number[] = [];
    for (const idx of lakeSet) {
      const r = Math.floor(idx / cols), c = idx % cols;
      let isShore = false;
      for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]] as [number,number][]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || !lakeSet.has(nr * cols + nc)) {
          isShore = true; break;
        }
      }
      if (isShore) { distFromShore[idx] = 0; shoreQueue.push(idx); }
    }
    let bhead = 0;
    while (bhead < shoreQueue.length) {
      const idx = shoreQueue[bhead++];
      const r = Math.floor(idx / cols), c = idx % cols;
      for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]] as [number,number][]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const ni = nr * cols + nc;
        if (!lakeSet.has(ni) || distFromShore[ni] >= 0) continue;
        distFromShore[ni] = distFromShore[idx] + 1;
        shoreQueue.push(ni);
      }
    }
    let maxDist = 1;
    for (const i of lakeSet) if (distFromShore[i] > maxDist) maxDist = distFromShore[i];

    // For each lake cell: IDW depth from all seed cells, then taper by shore distance
    const out = new Float32Array(rows * cols).fill(0);
    for (const idx of lakeSet) {
      const d0 = globathy_grid[Math.floor(idx / cols)]?.[idx % cols] ?? 0;
      if (d0 > 0) { out[idx] = d0; continue; } // already known

      const r = Math.floor(idx / cols), c = idx % cols;

      // IDW: use nearest ~16 seeds for speed (already limited by lake size)
      let wsum = 0, dsum = 0;
      for (const s of seeds) {
        const dr = r - s.r, dc = c - s.c;
        const dist2 = dr * dr + dc * dc;
        if (dist2 === 0) { dsum = s.depth; wsum = 1; break; }
        const w = 1 / dist2; // IDW power=2
        wsum += w;
        dsum += w * s.depth;
      }
      const idwDepth = wsum > 0 ? dsum / wsum : 0;

      // Taper: smoothstep from shore (0) to interior (1), so depth→0 at shoreline
      const t = distFromShore[idx] / maxDist;
      const taper = t * t * (3 - 2 * t); // smoothstep

      out[idx] = idwDepth * taper;
    }
    return out;
  }, [globathy_grid, lakeSet, rows, cols]);

  // ── Build unified elevation grid ──
  // DEM everywhere; inside the lake → use WSE − interpolated depth (IDW-filled bowl).
  const { grid, elevMin, elevMax } = useMemo(() => {
    let mn = Infinity, mx = -Infinity;
    const g: number[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: number[] = [];
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const dem = elevation_grid[r][c] ?? WSE;
        let elev: number;
        if (lakeSet.has(idx)) {
          // Use interpolated depth (covers both GLOBathy-known and IDW-filled cells).
          // At the shoreline taper=0 so depth≈0 and elev≈WSE, meeting terrain smoothly.
          const depth = interpDepthGrid ? interpDepthGrid[idx] : (globathy_grid?.[r]?.[c] ?? 0);
          elev = WSE - depth;
        } else {
          elev = dem;
        }
        row.push(elev);
        if (elev < mn) mn = elev;
        if (elev > mx) mx = elev;
      }
      g.push(row);
    }
    return { grid: g, elevMin: mn, elevMax: mx };
  }, [elevation_grid, globathy_grid, interpDepthGrid, lakeSet, WSE, rows, cols]);

  // ── Vertical exaggeration ──
  const range = Math.max(elevMax - elevMin, 1);
  const VE = 1.5 / range;
  const toY = useCallback((e: number) => (e - WSE) * VE, [WSE, VE]);

  // ── X/Z positions ──
  const xzArr = useMemo(() => {
    const a = new Float32Array(rows * cols * 2);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        a[i * 2] = (c / (cols - 1) - 0.5) * S * aspect;
        a[i * 2 + 1] = (r / (rows - 1) - 0.5) * S;
      }
    return a;
  }, [rows, cols, aspect]);

  // ── Satellite texture ──
  const satTex = useSatelliteTexture(
    x_coords[0], y_coords[0],
    x_coords[x_coords.length - 1], y_coords[y_coords.length - 1],
  );

  // ── Terrain geometry ──
  const { terrainGeo } = useMemo(() => {
    const pos = new Float32Array(rows * cols * 3);
    const uv = new Float32Array(rows * cols * 2);
    const col = new Float32Array(rows * cols * 3); // fallback vertex colors

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        pos[i * 3] = xzArr[i * 2];
        pos[i * 3 + 1] = toY(grid[r][c]);
        pos[i * 3 + 2] = xzArr[i * 2 + 1];

        uv[i * 2] = c / (cols - 1);
        uv[i * 2 + 1] = r / (rows - 1);

        // Vertex color fallback (green-brown terrain, blue water)
        const depth = globathy_grid?.[r]?.[c] ?? 0;
        if (depth > 0) {
          const t = Math.min(depth / maxD, 1);
          col[i * 3] = 0.1; col[i * 3 + 1] = 0.3 + 0.4 * (1 - t); col[i * 3 + 2] = 0.5 + 0.4 * (1 - t);
        } else {
          col[i * 3] = 0.42; col[i * 3 + 1] = 0.50; col[i * 3 + 2] = 0.30;
        }
      }
    }

    const idx: number[] = [];
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < cols - 1; c++) {
        const i = r * cols + c;
        idx.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1);
      }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return { terrainGeo: g };
  }, [grid, globathy_grid, maxD, rows, cols, xzArr, toY]);

  // ── Water surface plane ──
  // Water always sits at WSE (surface level). waterFraction controls how much
  // of the lake area is covered — not the depth. When fraction shrinks, the
  // lake recedes from the edges (shallowest cells dry out first).
  const wf = Math.max(0, Math.min(1, waterFraction));
  const waterY = toY(WSE) + 0.03; // always at surface + tiny nudge

  // Sort lake cells by depth (deepest first). When wf < 1, only keep the
  // deepest wf fraction of cells → lake shrinks from edges inward.
  const activeLake = useMemo(() => {
    if (wf >= 0.99) return lakeSet; // full — use all lake cells
    const cells = Array.from(lakeSet).map(idx => {
      const r = Math.floor(idx / cols), c = idx % cols;
      const depth = globathy_grid?.[r]?.[c] ?? 0;
      return { idx, depth };
    });
    cells.sort((a, b) => b.depth - a.depth); // deepest first
    const keep = Math.max(1, Math.round(cells.length * wf));
    return new Set(cells.slice(0, keep).map(c => c.idx));
  }, [lakeSet, wf, globathy_grid, cols]);

  const waterGeo = useMemo(() => {
    // Include a quad if ANY of its 4 corners is in the active lake.
    // Each vertex carries an alpha value: 1.0 if it's a lake cell, 0.0 if not.
    // This lets the fragment shader smoothly fade the water edge.
    const pos = new Float32Array(rows * cols * 3);
    const alpha = new Float32Array(rows * cols); // per-vertex water presence

    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        pos[i * 3] = xzArr[i * 2];
        pos[i * 3 + 1] = waterY;
        pos[i * 3 + 2] = xzArr[i * 2 + 1];
        alpha[i] = activeLake.has(i) ? 1.0 : 0.0;
      }

    const idx: number[] = [];
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < cols - 1; c++) {
        const i = r * cols + c;
        const corners = [i, i + 1, i + cols, i + cols + 1];
        // Include quad if at least one corner is wet
        if (corners.some(ci => activeLake.has(ci)))
          idx.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1);
      }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('waterAlpha', new THREE.Float32BufferAttribute(alpha, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [rows, cols, xzArr, activeLake, waterY]);

  // ── Extruded base ──
  const baseGeo = useMemo(() => {
    const minY = toY(elevMin);
    const baseY = minY - BASE_H;
    const positions: number[] = [];
    const indices: number[] = [];

    const wall = (r0: number, c0: number, r1: number, c1: number) => {
      const i0 = r0 * cols + c0, i1 = r1 * cols + c1;
      const x0 = xzArr[i0 * 2], z0 = xzArr[i0 * 2 + 1], y0 = toY(grid[r0][c0]);
      const x1 = xzArr[i1 * 2], z1 = xzArr[i1 * 2 + 1], y1 = toY(grid[r1][c1]);
      const b = positions.length / 3;
      positions.push(x0, y0, z0, x1, y1, z1, x1, baseY, z1, x0, baseY, z0);
      indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };

    for (let c = 0; c < cols - 1; c++) { wall(0, c, 0, c + 1); wall(rows - 1, c, rows - 1, c + 1); }
    for (let r = 0; r < rows - 1; r++) { wall(r, 0, r + 1, 0); wall(r, cols - 1, r + 1, cols - 1); }

    // Bottom face
    const cx = [
      [xzArr[0], xzArr[1]],
      [xzArr[(cols - 1) * 2], xzArr[(cols - 1) * 2 + 1]],
      [xzArr[((rows - 1) * cols + cols - 1) * 2], xzArr[((rows - 1) * cols + cols - 1) * 2 + 1]],
      [xzArr[((rows - 1) * cols) * 2], xzArr[((rows - 1) * cols) * 2 + 1]],
    ];
    const b = positions.length / 3;
    for (const [x, z] of cx) positions.push(x, baseY, z);
    indices.push(b, b + 2, b + 1, b, b + 3, b + 2);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, [grid, elevMin, rows, cols, xzArr, toY]);

  const meshRef = useRef<THREE.Mesh>(null);
  const depthAt = useCallback((r: number, c: number) => {
    const idx = r * cols + c;
    return interpDepthGrid ? interpDepthGrid[idx] : (globathy_grid?.[r]?.[c] ?? 0);
  }, [interpDepthGrid, globathy_grid, cols]);

  return (
    <>
      {/* Terrain */}
      <mesh ref={meshRef} geometry={terrainGeo}>
        <meshStandardMaterial
          key={satTex ? 'sat' : 'vert'}
          map={satTex ?? undefined}
          vertexColors={!satTex}
          side={THREE.DoubleSide}
          roughness={0.9}
        />
      </mesh>

      {/* Water surface — smooth boundary via per-vertex alpha fade */}
      <mesh geometry={waterGeo} renderOrder={1}>
        <shaderMaterial
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          uniforms={{ baseOpacity: { value: 0.78 } }}
          vertexShader={`
            attribute float waterAlpha;
            varying float vAlpha;
            void main() {
              vAlpha = waterAlpha;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            varying float vAlpha;
            uniform float baseOpacity;
            void main() {
              // Smooth-step so partial-coverage quads fade gracefully
              float a = smoothstep(0.0, 1.0, vAlpha) * baseOpacity;
              if (a < 0.02) discard;
              gl_FragColor = vec4(0.098, 0.463, 0.824, a);
            }
          `}
        />
      </mesh>

      {/* Base block */}
      <mesh geometry={baseGeo}>
        <meshStandardMaterial color="#5c3a1e" side={THREE.DoubleSide} roughness={1} />
      </mesh>

      <DepthProbe meshRef={meshRef} depthAt={depthAt}
        rows={rows} cols={cols} xzArr={xzArr} onTip={onTip} />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Time slider
// ─────────────────────────────────────────────────────────────────────────────
function TimeSlider({ dates, idx, playing, ended, onChange, onPlay, areaKm2 }: {
  dates: string[]; idx: number; playing: boolean; ended: boolean;
  onChange: (i: number) => void; onPlay: () => void; areaKm2: number;
}) {
  if (!dates.length) return null;
  return (
    <div className="absolute bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur border-t border-slate-700 px-4 py-3 z-10">
      <div className="flex items-center gap-3">
        <button onClick={onPlay}
          className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white text-sm ${ended ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-sky-500 hover:bg-sky-400'}`}>
          {ended ? '↺' : playing ? '⏸' : '▶'}
        </button>
        <div className="flex-1 flex flex-col gap-1">
          <input type="range" min={0} max={dates.length - 1} value={idx}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full accent-sky-500 cursor-pointer" />
          <div className="flex justify-between text-[10px] text-slate-400">
            <span>{dates[0]}</span>
            <span className="text-sky-400 font-semibold text-xs">
              {dates[idx]} · {areaKm2.toFixed(2)} km²
            </span>
            <span>{dates[dates.length - 1]}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Root component
// ─────────────────────────────────────────────────────────────────────────────
interface Props {
  terrain: TerrainData;
  waterHistory: WaterHistoryData | null;
  lakeGeojson: object | null;
}

const TerrainView3D: React.FC<Props> = ({ terrain, waterHistory, lakeGeojson }) => {
  const [monthIdx, setMonthIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [tip, setTip] = useState<Tip | null>(null);
  const animRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const monthly = waterHistory?.monthly_data ?? [];
  const dates = monthly.map((m) => m.date);
  const cur = monthly[monthIdx] ?? null;
  const areaKm2 = cur?.water_area_km2 ?? 0;
  const wf = cur?.water_fraction ?? 1.0;

  const handlePlay = useCallback(() => {
    if (ended) { setMonthIdx(0); setEnded(false); setPlaying(true); }
    else setPlaying((p) => !p);
  }, [ended]);

  useEffect(() => {
    if (playing && dates.length > 1) {
      animRef.current = setInterval(() => {
        setMonthIdx((i) => {
          if (i >= dates.length - 1) { setPlaying(false); setEnded(true); return i; }
          return i + 1;
        });
      }, 500);
    } else if (animRef.current) { clearInterval(animRef.current); animRef.current = null; }
    return () => { if (animRef.current) clearInterval(animRef.current); };
  }, [playing, dates.length]);

  return (
    <div className="relative h-full w-full flex flex-col bg-slate-900">
      {/* Info overlay */}
      <div className="absolute top-3 left-3 z-10">
        <div className="bg-slate-900/80 backdrop-blur rounded-lg px-3 py-2 border border-slate-700 text-xs space-y-0.5">
          <p className="text-slate-300 font-semibold">3D Terrain & Bathymetry</p>
          <p className="text-slate-400">Surface: <span className="text-sky-400">{terrain.water_surface_elevation.toFixed(1)} m ASL</span></p>
          <p className="text-slate-400">Max depth: <span className="text-sky-400">{terrain.max_depth_m.toFixed(1)} m</span></p>
          <p className="text-slate-400">Volume: <span className="text-slate-300">{terrain.volume_estimate_mcm.toFixed(2)} MCM</span></p>
          {cur?.volume_mcm != null && (
            <p className="text-slate-400">Current: <span className="text-sky-400 font-semibold">{cur.volume_mcm.toFixed(2)} MCM</span></p>
          )}
          {areaKm2 > 0 && (
            <p className="text-slate-400">Area: <span className="text-sky-400">{areaKm2.toFixed(2)} km²</span></p>
          )}
        </div>
      </div>

      {/* Depth tooltip */}
      {tip && (
        <div className="fixed z-50 pointer-events-none bg-slate-800/95 border border-sky-500/60 rounded-lg px-3 py-2 text-xs shadow-lg"
          style={{ left: tip.screenX + 14, top: tip.screenY - 36 }}>
          <span className="text-slate-400">Depth: </span>
          <span className="text-sky-400 font-semibold">
            {tip.depth > 0 ? `${tip.depth.toFixed(1)} m` : '< 1 m'}
          </span>
        </div>
      )}

      <div className="flex-1" style={{ paddingBottom: dates.length > 0 ? '80px' : '0' }}>
        <Canvas
          camera={{ position: [0, 8, 12], fov: 45, near: 0.1, far: 500 }}
          gl={{ antialias: true }}
          style={{ background: 'linear-gradient(to bottom, #0f172a, #1e3a5f)' }}
        >
          <ambientLight intensity={0.6} />
          <directionalLight position={[5, 10, 5]} intensity={1.0} />
          <directionalLight position={[-3, 5, -3]} intensity={0.3} color="#b0c4de" />
          <Scene terrain={terrain} waterFraction={wf} lakeGeojson={lakeGeojson} onTip={setTip} />
          <OrbitControls enablePan enableZoom enableRotate
            minDistance={3} maxDistance={35} maxPolarAngle={Math.PI / 2.1} />
        </Canvas>
      </div>

      {dates.length > 0 && (
        <TimeSlider dates={dates} idx={monthIdx} playing={playing} ended={ended}
          onChange={(i) => { setMonthIdx(i); setEnded(false); }}
          onPlay={handlePlay} areaKm2={areaKm2} />
      )}
    </div>
  );
};

export default TerrainView3D;
