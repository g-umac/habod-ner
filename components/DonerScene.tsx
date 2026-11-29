"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/** Drehender 3D-Dönerspieß vor glühendem Grill, mit fliegenden Zutaten und Glut. */
export default function DonerScene() {
  const figRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const fig = figRef.current;
    const canvas = canvasRef.current;
    if (!fig || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(o: T) => (disposables.push(o), o);

    /* Fleischtextur */
    const tc = document.createElement("canvas");
    tc.width = tc.height = 512;
    const g = tc.getContext("2d")!;
    g.fillStyle = "#8a4a22";
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 3) {
      const v = Math.random();
      g.fillStyle = v < 0.25 ? "#5e2c12" : v < 0.5 ? "#a65a2a" : v < 0.7 ? "#c07a3e" : v < 0.8 ? "#d9a066" : "#7a3d1b";
      g.globalAlpha = 0.55 + Math.random() * 0.45;
      g.fillRect(0, y, 512, 2 + Math.random() * 3);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 512, y = Math.random() * 512, r = 1 + Math.random() * 5;
      g.fillStyle = Math.random() < 0.6 ? "rgba(45,18,6,.7)" : "rgba(230,170,100,.6)";
      g.beginPath();
      g.ellipse(x, y, r * 2.4, r * 0.7, 0, 0, 7);
      g.fill();
    }
    const tex = track(new THREE.CanvasTexture(tc));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;

    /* Spieß-Profil (oben breiter) */
    const prof = [[0, -1.72], [0.5, -1.68], [0.62, -1.4], [0.8, -0.9], [0.95, -0.3], [1.05, 0.3], [1.14, 0.9], [1.2, 1.35], [1.12, 1.62], [0.7, 1.74], [0, 1.78]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const geo = track(new THREE.LatheGeometry(prof, 128));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const vv = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      vv.fromBufferAttribute(pos, i);
      if (Math.hypot(vv.x, vv.z) < 0.05) continue;
      const a = Math.atan2(vv.z, vv.x);
      const d = 1 + 0.035 * Math.sin(vv.y * 38 + Math.sin(a * 3) * 2) + 0.025 * Math.sin(a * 11 + vv.y * 7) + 0.02 * (Math.random() - 0.5);
      pos.setXYZ(i, vv.x * d, vv.y, vv.z * d);
    }
    geo.computeVertexNormals();
    const meat = new THREE.Mesh(geo, track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, emissive: 0x3a1100, emissiveIntensity: 0.35 })));

    const steel = track(new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 0.9, roughness: 0.25 }));
    const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 24)), steel);
    const plateTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 48)), steel);
    plateTop.position.y = 1.86;
    const plateBot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.72, 0.62, 0.1, 48)), steel);
    plateBot.position.y = -1.8;
    const spit = new THREE.Group();
    spit.add(meat, rod, plateTop, plateBot);

    /* Glühender Grill */
    const gc = document.createElement("canvas");
    gc.width = 128;
    gc.height = 512;
    const gg = gc.getContext("2d")!;
    const grad = gg.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, "#3a0d02");
    grad.addColorStop(0.5, "#ff6a10");
    grad.addColorStop(1, "#3a0d02");
    gg.fillStyle = "#200800";
    gg.fillRect(0, 0, 128, 512);
    for (let y = 8; y < 512; y += 26) {
      gg.fillStyle = grad;
      gg.fillRect(10, y, 108, 14);
    }
    const gtex = track(new THREE.CanvasTexture(gc));
    gtex.colorSpace = THREE.SRGBColorSpace;
    const dark = track(new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.4 }));
    const glow = track(new THREE.MeshStandardMaterial({ map: gtex, emissive: 0xffffff, emissiveMap: gtex, emissiveIntensity: 1.1 }));
    const back = track(new THREE.MeshStandardMaterial({ color: 0x222222 }));
    const grill = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 3.6, 0.18)), [dark, dark, dark, dark, glow, back]);
    grill.position.set(-1.25, 0, -1.55);
    grill.rotation.y = 0.55;

    /* Zutaten im Flug */
    const toppings = new THREE.Group();
    const tomatoM = track(new THREE.MeshStandardMaterial({ color: 0xe03524, roughness: 0.45 }));
    const tomatoIn = track(new THREE.MeshStandardMaterial({ color: 0xff7a5c, roughness: 0.5 }));
    const onionM = track(new THREE.MeshStandardMaterial({ color: 0xf1e4f6, roughness: 0.4, emissive: 0x2a1030, emissiveIntensity: 0.2 }));
    const leafM = track(new THREE.MeshStandardMaterial({ color: 0x5fae3a, roughness: 0.6, side: THREE.DoubleSide }));
    const tomOut = track(new THREE.CylinderGeometry(0.26, 0.26, 0.07, 32));
    const tomInG = track(new THREE.CylinderGeometry(0.2, 0.2, 0.075, 32));
    const ring = track(new THREE.TorusGeometry(0.2, 0.045, 12, 40));
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.bezierCurveTo(0.25, 0.1, 0.3, 0.4, 0, 0.55);
    leafShape.bezierCurveTo(-0.3, 0.4, -0.25, 0.1, 0, 0);
    const leafG = track(new THREE.ShapeGeometry(leafShape, 12));
    type Item = THREE.Object3D & { userData: { a: number; r: number; y: number; sp: number; rx: number; ry: number } };
    const items: Item[] = [];
    for (let i = 0; i < 14; i++) {
      let m: THREE.Object3D;
      const k = i % 3;
      if (k === 0) {
        m = new THREE.Group();
        m.add(new THREE.Mesh(tomOut, tomatoM), new THREE.Mesh(tomInG, tomatoIn));
      } else if (k === 1) m = new THREE.Mesh(ring, onionM);
      else m = new THREE.Mesh(leafG, leafM);
      m.userData = { a: (i / 14) * Math.PI * 2, r: 2 + Math.random() * 0.6, y: -1.5 + Math.random() * 3, sp: 0.15 + Math.random() * 0.2, rx: Math.random() * 2, ry: Math.random() * 2 };
      toppings.add(m);
      items.push(m as Item);
    }

    /* Glut-Partikel */
    const N = 160;
    const pg = track(new THREE.BufferGeometry());
    const pa = new Float32Array(N * 3);
    const pv: number[] = [];
    for (let i = 0; i < N; i++) {
      pa[i * 3] = -1.1 + (Math.random() - 0.5) * 1.2;
      pa[i * 3 + 1] = -1.8 + Math.random() * 3.6;
      pa[i * 3 + 2] = -1.2 + (Math.random() - 0.5) * 0.6;
      pv.push(0.004 + Math.random() * 0.01);
    }
    pg.setAttribute("position", new THREE.BufferAttribute(pa, 3));
    const sc = document.createElement("canvas");
    sc.width = sc.height = 32;
    const sg = sc.getContext("2d")!;
    const rg = sg.createRadialGradient(16, 16, 0, 16, 16, 16);
    rg.addColorStop(0, "rgba(255,230,140,1)");
    rg.addColorStop(0.4, "rgba(255,120,30,.8)");
    rg.addColorStop(1, "rgba(255,60,0,0)");
    sg.fillStyle = rg;
    sg.fillRect(0, 0, 32, 32);
    const emberTex = track(new THREE.CanvasTexture(sc));
    const embers = new THREE.Points(pg, track(new THREE.PointsMaterial({ size: 0.09, map: emberTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));

    /* Licht (physikalische Einheiten seit three r155) */
    scene.add(new THREE.HemisphereLight(0xffe2c4, 0x0a3a1c, 2.3));
    const key = new THREE.DirectionalLight(0xffffff, 2.8);
    key.position.set(3, 4, 5);
    scene.add(key);
    const fire = new THREE.PointLight(0xff6a1a, 28, 8, 1.6);
    fire.position.set(-1.1, 0, -1);
    scene.add(fire);
    const rim = new THREE.DirectionalLight(0xffd200, 1.9);
    rim.position.set(-4, 2, -3);
    scene.add(rim);

    const root = new THREE.Group();
    root.add(spit, grill, toppings, embers);
    scene.add(root);

    const size = () => {
      const w = fig.clientWidth, h = fig.clientHeight;
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.position.set(0, 0.6, w < 520 ? 10.5 : 8.6);
      cam.lookAt(0, 0, 0);
      cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(size);
    ro.observe(fig);
    size();

    /* Interaktion */
    let dragging = false, lx = 0, spinV = 0, tiltX = 0, tiltY = 0, tX = 0, tY = 0;
    const down = (e: PointerEvent) => { dragging = true; lx = e.clientX; canvas.setPointerCapture(e.pointerId); };
    const up = () => { dragging = false; };
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      tY = ((e.clientX - r.left) / r.width - 0.5) * 0.5;
      tX = ((e.clientY - r.top) / r.height - 0.5) * 0.25;
      if (dragging) { spinV += (e.clientX - lx) * 0.004; lx = e.clientX; }
    };
    const leave = () => { tX = 0; tY = 0; };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", leave);

    const timer = new THREE.Timer();
    let raf = 0;
    let visible = true;
    const loop = (ts: number) => {
      if (!visible) { raf = 0; return; }
      timer.update(ts);
      const dt = Math.min(timer.getDelta(), 0.05), t = timer.getElapsed();
      spit.rotation.y += (reduce ? 0 : 0.35 * dt) + spinV;
      spinV *= 0.92;
      const sy = Math.min(window.scrollY / window.innerHeight, 1);
      tiltX += (tX + sy * 0.25 - tiltX) * 0.06;
      tiltY += (tY - tiltY) * 0.06;
      root.rotation.x = tiltX;
      root.rotation.y = tiltY - 0.15;
      for (const m of items) {
        const u = m.userData, a = u.a + (reduce ? 0 : t * u.sp);
        m.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 0.8 + u.a) * 0.2, Math.sin(a) * u.r * 0.7);
        m.rotation.set(u.rx + t * 0.6, u.ry + t * 0.4, 0);
      }
      if (!reduce) {
        for (let i = 0; i < N; i++) {
          pa[i * 3 + 1] += pv[i];
          pa[i * 3] += Math.sin(t * 2 + i) * 0.002;
          if (pa[i * 3 + 1] > 2) { pa[i * 3 + 1] = -1.8; pa[i * 3] = -1.1 + (Math.random() - 0.5) * 1.2; }
        }
        pg.attributes.position.needsUpdate = true;
      }
      fire.intensity = 28 + Math.sin(t * 7) * 3 + Math.sin(t * 13) * 1.8;
      renderer.render(scene, cam);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(fig);
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  return (
    <div className="fig" ref={figRef}>
      <canvas ref={canvasRef} aria-label="Drehender 3D-Dönerspieß vor einem glühenden Grill" style={failed ? { display: "none" } : undefined} />
      <div className="fallback" style={failed ? { display: "grid" } : undefined}>HABO</div>
      <div className="hint" style={{ padding: "6px 14px", pointerEvents: "none" }}>Ziehen zum Drehen</div>
    </div>
  );
}
