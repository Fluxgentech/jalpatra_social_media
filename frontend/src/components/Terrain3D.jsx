import React, { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Vanilla three.js 3D bathymetry renderer.
 * React-19 safe — does not use @react-three/fiber (which crashes on React 19).
 *
 * Props:
 *  - elevationGrid: number[rows][cols]  (meters)
 *  - height:        pixel height for the canvas container
 */
export default function Terrain3D({ elevationGrid, height = 320 }) {
  const mountRef = useRef(null);
  const stateRef = useRef({ raf: 0, mouse: { x: 0, y: 0 }, rot: 0.6 });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !elevationGrid || !elevationGrid.length) return;

    const rows = elevationGrid.length;
    const cols = elevationGrid[0].length;
    if (!cols) return;

    const w = mount.clientWidth || 600;
    const h = height;

    // Compute min/max elevation
    let minE = Infinity, maxE = -Infinity;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = elevationGrid[r][c];
        if (v == null || !isFinite(v)) continue;
        if (v < minE) minE = v;
        if (v > maxE) maxE = v;
      }
    }
    if (!isFinite(minE) || !isFinite(maxE) || minE === maxE) {
      minE = 0; maxE = 1;
    }
    const range = maxE - minE || 1;

    // Scene, camera, renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0E1A13);

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 200);
    camera.position.set(0, 26, 34);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    mount.appendChild(renderer.domElement);

    // Plane geometry with per-vertex elevation displacement
    const planeW = 40;
    const planeH = 40 * (rows / cols);
    const geom = new THREE.PlaneGeometry(planeW, planeH, cols - 1, rows - 1);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const zScale = 12; // exaggerate depth

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const raw = elevationGrid[r][c];
        const e = raw == null || !isFinite(raw) ? minE : raw;
        // Below surface -> negative Y (depth). We map elevation so max=0, deeper=lower.
        const norm = (e - minE) / range; // 0 (shallowest low) .. 1 (highest)
        // Invert: deeper points sink further (elevation low = lake bottom)
        const y = (norm - 1) * zScale; // range: -zScale .. 0
        pos.setY(idx, y);

        // Color ramp: deep = dark blue, shallow = cyan/teal, high = tan
        const t = norm;
        let cr, cg, cb;
        if (t < 0.35) {
          // deep water — dark navy → teal
          const k = t / 0.35;
          cr = 0.05 + k * 0.10;
          cg = 0.15 + k * 0.35;
          cb = 0.35 + k * 0.30;
        } else if (t < 0.7) {
          // shoreline — teal → sand
          const k = (t - 0.35) / 0.35;
          cr = 0.15 + k * 0.65;
          cg = 0.50 + k * 0.20;
          cb = 0.65 - k * 0.35;
        } else {
          // land — sand → warm brown
          const k = (t - 0.7) / 0.3;
          cr = 0.80 - k * 0.15;
          cg = 0.70 - k * 0.30;
          cb = 0.30 - k * 0.15;
        }
        colors[idx * 3] = cr;
        colors[idx * 3 + 1] = cg;
        colors[idx * 3 + 2] = cb;
      }
    }
    geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: false,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.y = 4;
    scene.add(mesh);

    // Wireframe overlay
    const wireGeom = new THREE.WireframeGeometry(geom);
    const wire = new THREE.LineSegments(wireGeom, new THREE.LineBasicMaterial({ color: 0x5B7A5D, transparent: true, opacity: 0.15 }));
    wire.position.copy(mesh.position);
    scene.add(wire);

    // Water plane at surface (top of range) — subtle glass
    const waterGeom = new THREE.PlaneGeometry(planeW, planeH);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x7BA8C2,
      transparent: true,
      opacity: 0.25,
      roughness: 0.1,
      metalness: 0.6,
    });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 4; // top of terrain
    scene.add(water);

    // Lights
    const ambient = new THREE.AmbientLight(0xF7F5F0, 0.55);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xE8A365, 0.9);
    dir.position.set(-15, 30, 20);
    scene.add(dir);
    const dir2 = new THREE.DirectionalLight(0x7BA8C2, 0.5);
    dir2.position.set(20, 15, -15);
    scene.add(dir2);

    // Interaction: drag to rotate
    let isDown = false;
    let lastX = 0;
    const onDown = (e) => { isDown = true; lastX = (e.touches ? e.touches[0].clientX : e.clientX); };
    const onUp = () => { isDown = false; };
    const onMove = (e) => {
      if (!isDown) return;
      const x = e.touches ? e.touches[0].clientX : e.clientX;
      const dx = x - lastX;
      lastX = x;
      stateRef.current.rot -= dx * 0.005;
    };
    renderer.domElement.addEventListener("mousedown", onDown);
    renderer.domElement.addEventListener("touchstart", onDown, { passive: true });
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchend", onUp);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("touchmove", onMove, { passive: true });

    // Animate
    const animate = () => {
      stateRef.current.rot += 0.0015; // slow auto-rotate
      const rot = stateRef.current.rot;
      const radius = 42;
      camera.position.x = Math.sin(rot) * radius;
      camera.position.z = Math.cos(rot) * radius;
      camera.position.y = 22;
      camera.lookAt(0, 2, 0);
      renderer.render(scene, camera);
      stateRef.current.raf = requestAnimationFrame(animate);
    };
    animate();

    // Resize handler
    const onResize = () => {
      const nw = mount.clientWidth || w;
      camera.aspect = nw / h;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(stateRef.current.raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchend", onUp);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchmove", onMove);
      renderer.domElement.removeEventListener("mousedown", onDown);
      renderer.domElement.removeEventListener("touchstart", onDown);
      geom.dispose();
      wireGeom.dispose();
      waterGeom.dispose();
      mat.dispose();
      waterMat.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, [elevationGrid, height]);

  return (
    <div
      ref={mountRef}
      data-testid="terrain-3d"
      style={{ width: "100%", height, background: "#0E1A13" }}
    />
  );
}
