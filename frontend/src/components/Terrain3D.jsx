import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";

/**
 * 3D terrain view of a lake's bathymetry.
 * `elevationGrid` is a 2D array [rows][cols] of elevation (m).
 * `waterSurface` is the surface elevation (m) — cells below get water color, above get terrain.
 */
export default function Terrain3D({ elevationGrid, waterSurface }) {
  const grid = elevationGrid;
  const geometry = useMemo(() => {
    if (!grid || grid.length === 0) return null;
    const rows = grid.length;
    const cols = grid[0].length;
    const geo = new THREE.PlaneGeometry(6, 6, cols - 1, rows - 1);
    // Compute min/max
    let minE = Infinity, maxE = -Infinity;
    for (const row of grid) for (const v of row) {
      if (v == null) continue;
      if (v < minE) minE = v;
      if (v > maxE) maxE = v;
    }
    const range = Math.max(0.01, maxE - minE);
    const surf = waterSurface != null ? waterSurface : maxE;
    // Assign Z heights and colors
    const colors = [];
    const positions = geo.attributes.position;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const v = grid[r][c];
        if (v == null) {
          positions.setZ(idx, 0);
          colors.push(0.4, 0.42, 0.36);
          continue;
        }
        const zn = ((v - minE) / range) * 2.0; // exaggerate
        positions.setZ(idx, zn);
        // color: below waterSurface = blue-teal, above = ochre-brown
        if (v <= surf) {
          const depth = (surf - v) / Math.max(0.01, surf - minE);
          colors.push(0.35 - depth * 0.15, 0.55 - depth * 0.15, 0.65 + depth * 0.05);
        } else {
          const above = (v - surf) / Math.max(0.01, maxE - surf);
          colors.push(0.5 + above * 0.3, 0.45 + above * 0.2, 0.3 + above * 0.1);
        }
      }
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, [grid, waterSurface]);

  if (!geometry) return null;
  return (
    <div className="w-full h-72" data-testid="terrain-3d">
      <Canvas camera={{ position: [4, 3.2, 4], fov: 45 }}>
        <ambientLight intensity={0.55} />
        <directionalLight position={[5, 6, 3]} intensity={0.9} />
        <directionalLight position={[-3, 4, -2]} intensity={0.35} color="#7BA8C2" />
        <Spinner geometry={geometry} />
        <OrbitControls enablePan={false} minDistance={3} maxDistance={12} maxPolarAngle={Math.PI / 2.15} />
      </Canvas>
    </div>
  );
}

const Spinner = ({ geometry }) => {
  const ref = useRef();
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * 0.08; });
  return (
    <mesh ref={ref} geometry={geometry}>
      <meshStandardMaterial vertexColors flatShading roughness={0.85} metalness={0.05} />
    </mesh>
  );
};
