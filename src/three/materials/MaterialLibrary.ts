import * as THREE from 'three';
import { useMemo } from 'react';
import { FABRICS, METALS, ROPES, WOODS } from '../../data/materials';
import type { MaterialSelection } from '../../data/types';

// ─────────────────────────────────────────────────────────────
//  System materiałów — proceduralne tekstury generowane w canvas
//  (zero ciężkich plików do pobrania). Docelowo można je zastąpić
//  skanami PBR (albedo/normal/roughness) ładowanymi leniwie.
// ─────────────────────────────────────────────────────────────

const cache = new Map<string, THREE.Texture>();

function rand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function canvasTex(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, color = true) {
  const k = `${key}:${size}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  draw(ctx, size);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(k, t);
  return t;
}

export function woodTexture(base: string, grain: string, size = 512, bump = false) {
  return canvasTex(`wood:${base}:${grain}:${bump}`, size, (ctx, s) => {
    const r = rand(base.length * 997 + grain.charCodeAt(2));
    ctx.fillStyle = bump ? '#808080' : base;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 140; i++) {
      const y0 = r() * s;
      const amp = 2 + r() * 10;
      const freq = 0.004 + r() * 0.012;
      const ph = r() * 10;
      ctx.beginPath();
      for (let x = 0; x <= s; x += 4) {
        const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 3.1 + ph) * amp * 0.25;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = bump ? `rgba(0,0,0,${0.05 + r() * 0.25})` : grain;
      ctx.globalAlpha = bump ? 1 : 0.08 + r() * 0.35;
      ctx.lineWidth = 0.6 + r() * 2.4;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // pores
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = bump ? 'rgba(0,0,0,0.25)' : `rgba(0,0,0,${r() * 0.12})`;
      ctx.fillRect(r() * s, r() * s, 1 + r() * 3, 1);
    }
  }, !bump);
}

export function brushedTexture(size = 512) {
  return canvasTex('brushed', size, (ctx, s) => {
    const r = rand(42);
    ctx.fillStyle = '#7a7a7a';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2400; i++) {
      const v = Math.floor(90 + r() * 90);
      ctx.strokeStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.lineWidth = r() * 1.2;
      const y = r() * s;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y + (r() - 0.5) * 2);
      ctx.stroke();
    }
  }, false);
}

export function ropeTexture(color: string, stripe: string, size = 256) {
  return canvasTex(`rope:${color}`, size, (ctx, s) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, s, s);
    const r = rand(7);
    const n = 22;
    for (let i = -n; i < n * 2; i++) {
      const y = (i / n) * s;
      ctx.strokeStyle = stripe;
      ctx.lineWidth = s / n / 2.4;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y + s / n);
      ctx.stroke();
      // fibre twist highlights
      ctx.strokeStyle = 'rgba(255,240,210,0.18)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 18; k++) {
        const x0 = (k / 18) * s;
        ctx.beginPath();
        ctx.moveTo(x0, y + (x0 / s) * (s / n) + 2);
        ctx.lineTo(x0 + 6, y + (x0 / s) * (s / n) + s / n / 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = `rgba(255,240,200,${r() * 0.12})`;
      ctx.fillRect(r() * s, r() * s, 2 + r() * 4, 1);
    }
  });
}

export function fabricTexture(color: string, pattern: string, size = 256) {
  return canvasTex(`fabric:${color}:${pattern}`, size, (ctx, s) => {
    const r = rand(color.charCodeAt(1) * 31 + pattern.length);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, s, s);
    if (pattern === 'boucle') {
      for (let i = 0; i < 9000; i++) {
        ctx.strokeStyle = r() > 0.5 ? `rgba(255,255,255,${0.04 + r() * 0.06})` : `rgba(0,0,0,${0.05 + r() * 0.08})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(r() * s, r() * s, 0.6 + r() * 1.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (pattern === 'weave') {
      for (let y = 0; y < s; y += 4) {
        ctx.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`;
        ctx.fillRect(0, y, s, 1);
      }
      for (let x = 0; x < s; x += 4) {
        ctx.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`;
        ctx.fillRect(x, 0, 1, s);
      }
    } else if (pattern === 'leather') {
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
        ctx.beginPath();
        ctx.arc(r() * s, r() * s, 1 + r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, 'rgba(255,255,255,0.06)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.1)');
      g.addColorStop(1, 'rgba(255,255,255,0.05)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }
  });
}

export interface StructureMaterials {
  wood: THREE.MeshPhysicalMaterial;
  woodEnd: THREE.MeshStandardMaterial;
  metal: THREE.MeshPhysicalMaterial;
  fabric: THREE.MeshPhysicalMaterial;
  cushion: THREE.MeshPhysicalMaterial;
  rope: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
}

export function makeMaterials(sel: MaterialSelection, hq: boolean): StructureMaterials {
  const w = WOODS[sel.wood];
  const m = METALS[sel.metal];
  const f = FABRICS[sel.fabric];
  const r = ROPES[sel.rope];
  const size = hq ? 512 : 256;

  const woodMap = woodTexture(w.base, w.grain, size);
  const wood = new THREE.MeshPhysicalMaterial({
    map: woodMap,
    ...(hq ? { bumpMap: woodTexture(w.base, w.grain, size, true) } : {}),
    bumpScale: 0.6,
    roughness: w.roughness,
    clearcoat: 0.35,
    clearcoatRoughness: 0.45,
  });
  const woodEnd = new THREE.MeshStandardMaterial({ color: new THREE.Color(w.grain), roughness: 0.7 });

  const metal = new THREE.MeshPhysicalMaterial({
    color: m.color,
    metalness: m.metalness,
    roughness: m.roughness,
    ...(m.brushed ? { roughnessMap: brushedTexture(size) } : {}),
    clearcoat: m.id === 'black' ? 0.2 : 0.6,
    clearcoatRoughness: 0.2,
  });

  const fabricMap = fabricTexture(f.color, f.pattern);
  const fabric = new THREE.MeshPhysicalMaterial({
    map: fabricMap,
    roughness: f.roughness,
    sheen: f.sheen,
    sheenColor: new THREE.Color(f.color).lerp(new THREE.Color('#ffffff'), 0.4),
    sheenRoughness: 0.5,
    side: THREE.DoubleSide,
  });
  const cushion = fabric.clone();
  cushion.side = THREE.FrontSide;

  const ropeMap = ropeTexture(r.color, r.stripe);
  const rope = new THREE.MeshStandardMaterial({ map: ropeMap, bumpMap: ropeMap, bumpScale: 1.2, roughness: 0.98, color: '#d8d2c8' });
  const dark = new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.6, metalness: 0.2 });

  return { wood, woodEnd, metal, fabric, cushion, rope, dark };
}

export function useStructureMaterials(sel: MaterialSelection, hq: boolean) {
  return useMemo(() => makeMaterials(sel, hq), [sel.wood, sel.metal, sel.fabric, sel.rope, hq]);
}
