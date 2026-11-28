import type { CatProfile, MaterialSelection, Post, StructureConfig, StructureElement } from '../data/types';
import { estimate, type Estimate } from './pricing';
import { recommend, type Recommendations } from './recommend';
import { validate, type ValidationResult } from './validation';
import { postHeight } from './geometry';
import { MODULES } from '../data/modules';

// ─────────────────────────────────────────────────────────────
//  Generator propozycji — 5 RÓŻNYCH typologii konstrukcyjnych
//  (nie warianty kolorystyczne), parametryzowanych profilem kota.
//  Deterministyczny: brak zewnętrznego API.
// ─────────────────────────────────────────────────────────────

export interface Proposal {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  config: StructureConfig;
  estimate: Estimate;
  validation: ValidationResult;
  dims: { w: number; d: number; h: number };
  modules: { label: string; qty: number }[];
  fit: 'hania' | 'skaza' | 'both';
}

let uidN = 0;
export const uid = (p = 'e') => `${p}${Date.now().toString(36).slice(-4)}${(uidN++).toString(36)}`;

const el = (type: StructureElement['type'], o: Partial<StructureElement>): StructureElement => ({
  id: uid(type.slice(0, 2)),
  type,
  x: 0,
  z: 0,
  rot: 0,
  ...MODULES[type].defaults,
  ...o,
});
const post = (id: string, x: number, z: number, height: number, o: Partial<Post> = {}): Post => ({
  id,
  x,
  z,
  height,
  toCeiling: false,
  climbable: true,
  diameter: 9,
  ...o,
});

const houseDims = (r: Recommendations) => {
  const h = Math.max(34, Math.ceil(r.minHouseEntry / 0.48) + 1);
  return { h, w: Math.max(40, h + 4) };
};
const pd = (r: Recommendations, min = 9) => Math.max(min, r.minPostDiameter);

const heightScale = (p: CatProfile) => (p.heightPref === 'high' ? 1.15 : p.heightPref === 'low' ? 0.8 : 1);

function monolith(_p: CatProfile, r: Recommendations, ceiling: number): StructureConfig {
  const pw = Math.max(r.minPlatformW, 40);
  const pdp = Math.max(r.minPlatformD, 34);
  const step = Math.min(r.maxStepHeight - 5, 45);
  const els: StructureElement[] = [];
  const angles = [0, 90, 180, 270, 45];
  let y = 45;
  let i = 0;
  while (y < ceiling - 50 && i < 5) {
    const a = (angles[i] * Math.PI) / 180;
    const off = 22;
    els.push(el('platform', { postId: 'c', x: 18 + Math.round(Math.cos(a) * off), z: Math.round(Math.sin(a) * off * 0.6), y, w: pw, d: pdp, rot: 0 }));
    y += step;
    i++;
  }
  els.push(el('hammock', { variant: 'sling', postId: 'c', x: 18, z: -24, y: Math.min(y, ceiling - 60), w: r.minHammockW + 6, d: 36 }));
  els.push(el('bed', { x: -16, z: 0, y: 4, w: Math.min(Math.max(r.minBedDiameter, 50), 54) }));
  return {
    name: 'Monolith',
    mount: 'floor-ceiling',
    base: { w: 90, d: 64, thickness: 4 },
    ceilingHeight: ceiling,
    posts: [post('c', 22, 0, ceiling, { toCeiling: true, diameter: pd(r, 12) })],
    elements: els,
    materials: { wood: 'walnut', metal: 'black', fabric: 'velvet-graphite', rope: 'sisal-black' },
  };
}

function pavilion(p: CatProfile, r: Recommendations): StructureConfig {
  const hs = Math.min(heightScale(p), 1);
  const H = Math.round(95 * hs);
  const hides = Math.max(1, r.wantsHides);
  const els: StructureElement[] = [
    el('house', { x: -32, z: 0, y: 4, w: Math.min(48, houseDims(r).w), d: 42, h: houseDims(r).h }),
    el('hammock', { variant: 'between-posts', postA: 'a', postB: 'b', y: Math.round(H * 0.62), w: 50, d: 38 }),
    el('hammock', { variant: 'between-posts', postA: 'c', postB: 'd', y: Math.round(H * 0.5), w: 50, d: 38 }),
    el('platform', { postId: 'b', x: 30, z: -12, y: H - 3, w: Math.max(r.minPlatformW, 52), d: Math.max(r.minPlatformD, 38) }),
    el('tunnel', { x: 30, z: 2, y: 4, w: 64, d: Math.max(28, r.minHouseEntry + 10), rot: 0 }),
  ];
  if (hides > 1) els.push(el('house', { postId: 'c', x: -32, z: 0, y: 50, w: Math.min(48, houseDims(r).w), d: 40, h: houseDims(r).h }));
  return {
    name: 'Pavilion',
    mount: 'freestanding',
    base: { w: 130, d: 64, thickness: 5 },
    ceilingHeight: 260,
    posts: [post('a', 4, -26, H, { diameter: pd(r) }), post('b', 58, -26, H, { diameter: pd(r) }), post('c', -58, 26, H + 20, { diameter: pd(r) }), post('d', 4, 26, H - 5, { diameter: pd(r) })],
    elements: els,
    materials: { wood: 'oak', metal: 'brass', fabric: 'boucle-ivory', rope: 'sisal-natural' },
  };
}

function gallery(p: CatProfile, r: Recommendations, ceilingH: number): StructureConfig {
  const step = Math.min(r.maxStepHeight - 8, 40);
  const els: StructureElement[] = [];
  const sw = Math.max(r.minPlatformW, 46);
  const levels = Math.max(3, Math.min(p.heightPref === 'low' ? 4 : 6, Math.floor((ceilingH - 90) / step)));
  for (let i = 0; i < levels; i++) {
    els.push(el('shelf', { x: (i % 2 === 0 ? -1 : 1) * (35 + (i % 3) * 18), y: 40 + i * step, w: sw, d: Math.max(28, r.minPlatformD) }));
  }
  els.push(el('house', { x: -80, z: -30, y: 40 + (levels - 1) * step + 3, w: houseDims(r).w, d: 36, h: houseDims(r).h }));
  els.push(el('bed', { x: 50, z: 0, y: 0, w: Math.max(r.minBedDiameter, 56) }));
  els.push(el('scratcher', { x: -10, z: 0, y: 0, h: 70, w: 14 }));
  return {
    name: 'Gallery Wall',
    mount: 'wall-system',
    base: { w: 200, d: 40, thickness: 2 },
    ceilingHeight: ceilingH,
    posts: [],
    elements: els,
    materials: { wood: 'oak-black', metal: 'gold-brushed', fabric: 'wool-camel', rope: 'jute' },
  };
}

function canopy(p: CatProfile, r: Recommendations, ceiling: number): StructureConfig {
  const hs = heightScale(p);
  const els: StructureElement[] = [
    el('hammock', { variant: 'between-posts', postA: 'a', postB: 'b', y: Math.round(70 * hs), w: 50, d: 38 }),
    el('hammock', { variant: 'between-posts', postA: 'b', postB: 'c', y: Math.round(110 * hs), w: 50, d: 38 }),
    el('arc', { postA: 'a', postB: 'c', y: Math.round(150 * hs), h: 45 }),
    el('arc', { postA: 'a', postB: 'b', y: Math.round(125 * hs), h: 30 }),
    el('platform', { postId: 'b', x: 40, z: -22, y: Math.round(150 * hs), w: Math.max(r.minPlatformW, 46), d: Math.max(r.minPlatformD, 36) }),
    el('hammock', { variant: 'hoop', postId: 'c', x: -26, z: -40, y: Math.round(165 * hs), w: Math.max(42, r.minHammockW), d: Math.max(42, r.minHammockW) }),
    el('bed', { x: 4, z: 8, y: 5, w: Math.min(56, Math.max(r.minBedDiameter, 50)) }),
  ];
  return {
    name: 'Canopy',
    mount: 'hybrid',
    base: { w: 120, d: 80, thickness: 5 },
    ceilingHeight: ceiling,
    posts: [post('a', -42, 28, Math.round(170 * hs), { diameter: pd(r) }), post('b', 42, 22, Math.round(180 * hs), { diameter: pd(r) }), post('c', -4, -30, ceiling, { toCeiling: true, diameter: pd(r, 11) })],
    elements: els,
    materials: { wood: 'birch', metal: 'gold-brushed', fabric: 'leather-cognac', rope: 'sisal-natural' },
  };
}

function grove(p: CatProfile, r: Recommendations): StructureConfig {
  const hs = heightScale(p);
  const posts = [
    post('a', -60, -20, Math.round(80 * hs), { diameter: pd(r) }),
    post('b', -20, 22, Math.round(125 * hs), { diameter: pd(r) }),
    post('c', 22, -22, Math.round(160 * hs), { diameter: pd(r, 10) }),
    post('d', 62, 18, Math.round(110 * hs), { diameter: pd(r) }),
  ];
  const ham = Math.max(2, Math.round(r.wantsHammocks));
  const els: StructureElement[] = [
    el('platform', { postId: 'a', x: -60, z: -20, y: posts[0].height, w: Math.max(r.minPlatformW, 40), d: Math.max(r.minPlatformD, 34) }),
    el('platform', { postId: 'c', x: 22, z: -22, y: posts[2].height, w: Math.max(r.minPlatformW, 46), d: Math.max(r.minPlatformD, 36) }),
    el('bridge', { postA: 'b', postB: 'c', y: Math.round(posts[1].height - 12), d: 24 }),
    el('bridge', { postA: 'a', postB: 'b', y: Math.round(posts[0].height - 25), d: 22 }),
    el('hammock', { variant: 'between-posts', postA: 'c', postB: 'd', y: Math.round(posts[3].height * 0.45), w: 48, d: 36 }),
    el('house', { postId: 'd', x: 40, z: 18, y: posts[3].height - houseDims(r).h - 2, w: houseDims(r).w, d: 38, h: houseDims(r).h }),
    el('ladder', { x: -30, z: -8, y: 5, h: Math.round(posts[0].height * 0.55), rot: 30 }),
  ];
  if (ham > 2) els.push(el('hammock', { variant: 'hoop', postId: 'b', x: -20, z: 50, y: Math.round(posts[1].height * 0.55), w: Math.max(42, r.minHammockW), d: Math.max(42, r.minHammockW) }));
  if (ham > 3) els.push(el('hammock', { variant: 'sling', postId: 'c', x: 22, z: -46, y: Math.round(posts[2].height * 0.72), w: 44, d: 34 }));
  return {
    name: 'Neural Grove',
    mount: p.heightPref === 'high' || r.designWeightKg >= 6 ? 'hybrid' : 'freestanding',
    base: { w: 150, d: 84, thickness: 5 },
    ceilingHeight: 260,
    posts,
    elements: els,
    materials: { wood: 'oak-smoked', metal: 'chrome', fabric: 'velvet-graphite', rope: 'sisal-natural' },
  };
}

function finalize(
  id: string,
  subtitle: string,
  description: string,
  fit: Proposal['fit'],
  c: StructureConfig,
  r: Recommendations,
): Proposal {
  const validation = validate(c, r);
  const counts = new Map<string, number>();
  c.elements.forEach((e) => counts.set(MODULES[e.type].label, (counts.get(MODULES[e.type].label) ?? 0) + 1));
  const modules = [{ label: 'Słupki', qty: c.posts.length }, ...[...counts].map(([label, qty]) => ({ label, qty }))].filter((m) => m.qty > 0);
  const h = Math.max(validation.maxHeight, ...c.posts.map((p) => postHeight(p, c)));
  return { id, name: c.name, subtitle, description, config: c, estimate: estimate(c), validation, dims: { w: c.base.w, d: c.base.d, h }, modules, fit };
}

export function generateProposals(profile: CatProfile, materialsOverride?: MaterialSelection, ceiling = 260): Proposal[] {
  const r = recommend(profile);
  const list: Proposal[] = [
    finalize('monolith', 'Kolumna podłoga–sufit', 'Jeden monumentalny słup rozparty między podłogą a sufitem. Spiralne platformy prowadzą w górę jak schody w wieży — maksimum wysokości na minimum podłogi.', 'skaza', monolith(profile, r, ceiling), r),
    finalize('pavilion', 'Niski pawilon wolnostojący', 'Szeroka, niska konstrukcja z domkiem, tunelem i dwoma hamakami. Bezpieczna bez kotwienia, idealna dla kotów, które wolą przytulność niż wysokość.', 'hania', pavilion(profile, r), r),
    finalize('gallery', 'System ścienny', 'Rytm półek na ścianie tworzy pionową galerię. Podłoga zostaje wolna, a kot zyskuje trasę pod sam sufit.', 'skaza', gallery(profile, r, ceiling), r),
    finalize('canopy', 'Hybryda z giętym metalem', 'Trzy słupy, organiczne łuki z giętej stali i hamaki zawieszone na różnych poziomach. Rzeźba, która jest też placem zabaw.', 'both', canopy(profile, r, ceiling), r),
    finalize('grove', 'Sieć słupów i mostków', 'Gaj słupków o różnych wysokościach połączonych mostkami — struktura inspirowana siecią neuronową. Dla kotów, które muszą być wszędzie.', 'both', grove(profile, r), r),
  ];
  if (materialsOverride) list.forEach((p) => (p.config.materials = { ...materialsOverride }));
  // re-estimate after material override
  if (materialsOverride) list.forEach((p) => (p.estimate = estimate(p.config)));
  return list;
}
