import type { CharacterId, StructureConfig } from '../../data/types';
import { elementCenter, perchTop, postHeight } from '../../lib/geometry';

// ─────────────────────────────────────────────────────────────
//  Nawigacja kota: punkty, na które może wskoczyć (perches),
//  przeszkody na podłodze i punkty zainteresowania (POI).
//  Wszystko w metrach, w przestrzeni świata.
// ─────────────────────────────────────────────────────────────

export interface Perch {
  id: string;
  x: number;
  y: number;
  z: number;
  r: number;
  label: string;
  kind: string;
  /** element id in the editable structure (if any) */
  elementId?: string;
}

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export interface Placed {
  key: string;
  config: StructureConfig;
  offset: [number, number, number];
  label: string;
}

const S = 0.01;

const KIND_LABEL: Record<string, string> = {
  platform: 'Platforma',
  shelf: 'Półka',
  bridge: 'Mostek',
  house: 'Dach domku',
  hammock: 'Hamak',
  bed: 'Legowisko',
  tunnel: 'Tunel',
};

export function perchesFor(p: Placed): Perch[] {
  const out: Perch[] = [];
  for (const e of p.config.elements) {
    const top = perchTop(e);
    if (top === null) continue;
    const c = elementCenter(p.config, e);
    out.push({
      id: `${p.key}:${e.id}`,
      x: c.x * S + p.offset[0],
      y: top * S + p.offset[1],
      z: c.z * S + p.offset[2],
      r: Math.max(0.05, (Math.min(e.w || 30, e.d || 30) / 2) * S * 0.45),
      label: KIND_LABEL[e.type] ?? e.type,
      kind: e.type,
      elementId: p.key === 'main' ? e.id : undefined,
    });
  }
  return out;
}

export function obstaclesFor(p: Placed): Obstacle[] {
  const out: Obstacle[] = [];
  const base = p.config.base.thickness;
  for (const post of p.config.posts) out.push({ x: post.x * S + p.offset[0], z: post.z * S + p.offset[2], r: (post.diameter / 2) * S + 0.06 });
  for (const e of p.config.elements) {
    if (e.y > base + 2) continue;
    if (e.type === 'house' || e.type === 'scratcher') {
      const c = elementCenter(p.config, e);
      out.push({ x: c.x * S + p.offset[0], z: c.z * S + p.offset[2], r: (Math.max(e.w, e.d) / 2) * S * (e.type === 'scratcher' ? 2.4 : 0.85) });
    }
  }
  return out;
}

export function groundHeight(placed: Placed[], x: number, z: number): number {
  let h = 0;
  for (const p of placed) {
    const c = p.config;
    if (c.mount === 'wall-system' && c.posts.length === 0) continue;
    if (Math.abs(x - p.offset[0]) <= (c.base.w / 2) * S && Math.abs(z - p.offset[2]) <= (c.base.d / 2) * S) h = Math.max(h, c.base.thickness * S + p.offset[1]);
  }
  return h;
}

export function highestPost(c: StructureConfig) {
  return Math.max(0, ...c.posts.map((p) => postHeight(p, c)));
}

/** Breadth-first plan of jumps from ground (or a perch) to a target perch. */
export function planJumps(from: { y: number; perchId: string | null }, target: Perch, perches: Perch[], reach: number): Perch[] | null {
  type Node = { p: Perch | null; prev: Node | null };
  const startY = from.y;
  const visited = new Set<string>();
  const startPerch = from.perchId ? perches.find((p) => p.id === from.perchId) ?? null : null;
  const queue: Node[] = [{ p: startPerch, prev: null }];
  if (startPerch) visited.add(startPerch.id);
  while (queue.length) {
    const n = queue.shift()!;
    const cy = n.p ? n.p.y : startY;
    if (n.p && n.p.id === target.id) {
      const path: Perch[] = [];
      let k: Node | null = n;
      while (k && k.p && k.p !== startPerch) {
        path.unshift(k.p);
        k = k.prev;
      }
      return path;
    }
    for (const q of perches) {
      if (visited.has(q.id)) continue;
      const dy = q.y - cy;
      const horiz = n.p ? Math.hypot(q.x - n.p.x, q.z - n.p.z) : 0;
      const ok = n.p ? (dy <= reach && dy >= -2.2 && horiz <= 1.05 + Math.max(0, -dy) * 0.3) : dy <= reach;
      if (ok) {
        visited.add(q.id);
        queue.push({ p: q, prev: n });
      }
    }
  }
  return null;
}

// ── Points of interest ──────────────────────────────────────
export interface Poi {
  id: string;
  label: string;
  x: number;
  z: number;
  /** focus point height */
  y: number;
  who: CharacterId | 'both';
  /** perch for the cat to try (resolved lazily) */
  perchId?: string;
  camDist: number;
}
