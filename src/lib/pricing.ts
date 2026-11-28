import { FABRICS, METALS, ROPES, WOODS } from '../data/materials';
import { BASE_PRICE_PER_DM2, MODULES, MOUNTS, POST_PRICE_PER_CM } from '../data/modules';
import type { ElementType, StructureConfig } from '../data/types';
import { postHeight } from './geometry';

// ─────────────────────────────────────────────────────────────
//  Szacunkowa wycena. CENY SĄ DANYMI PRZYKŁADOWYMI (placeholder) —
//  do zastąpienia cennikiem pracowni / API wyceny.
// ─────────────────────────────────────────────────────────────

export const PRICING_IS_SAMPLE_DATA = true;

export interface PriceLine {
  label: string;
  qty: number;
  amount: number;
}

export interface Estimate {
  lines: PriceLine[];
  net: number;
  low: number;
  high: number;
}

const WOOD_SHARE: Partial<Record<ElementType, number>> = { platform: 0.7, house: 0.75, bridge: 0.6, shelf: 0.7, ladder: 0.4, bed: 0.3 };
const FABRIC_SHARE: Partial<Record<ElementType, number>> = { hammock: 0.6, bed: 0.6, tunnel: 0.6, house: 0.15 };
const METAL_SHARE: Partial<Record<ElementType, number>> = { arc: 0.9, hammock: 0.3, ladder: 0.5, bridge: 0.3, platform: 0.2 };

export function estimate(c: StructureConfig): Estimate {
  const wood = WOODS[c.materials.wood].priceFactor;
  const metal = METALS[c.materials.metal].priceFactor;
  const fabric = FABRICS[c.materials.fabric].priceFactor;
  const rope = ROPES[c.materials.rope].priceFactor;

  const lines: PriceLine[] = [];
  const baseArea = (c.base.w * c.base.d) / 100;
  lines.push({ label: `Podstawa ${c.base.w}×${c.base.d} cm`, qty: 1, amount: Math.round(baseArea * BASE_PRICE_PER_DM2 * wood) });

  const postCm = c.posts.reduce((s, p) => s + postHeight(p, c) * (p.diameter / 9), 0);
  const climbCm = c.posts.filter((p) => p.climbable).reduce((s, p) => s + postHeight(p, c), 0);
  if (c.posts.length) lines.push({ label: `Słupki (${c.posts.length})`, qty: c.posts.length, amount: Math.round(postCm * POST_PRICE_PER_CM * (0.5 * wood + 0.5 * metal)) });
  if (climbCm) lines.push({ label: 'Owijka sizalowa', qty: 1, amount: Math.round(climbCm * 0.9 * rope) });

  const groups = new Map<ElementType, { qty: number; amount: number }>();
  for (const e of c.elements) {
    const m = MODULES[e.type];
    const sizeF = e.w && m.defaults.w ? Math.max(0.7, (e.w * Math.max(e.d, 1)) / (m.defaults.w * Math.max(m.defaults.d, 1))) ** 0.6 : 1;
    const ws = WOOD_SHARE[e.type] ?? 0.2;
    const fs = FABRIC_SHARE[e.type] ?? 0;
    const ms = METAL_SHARE[e.type] ?? 0.1;
    const rest = Math.max(0, 1 - ws - fs - ms);
    const f = ws * wood + fs * fabric + ms * metal + rest * (e.type === 'scratcher' ? rope : 1);
    const amount = m.basePrice * sizeF * f;
    const g = groups.get(e.type) ?? { qty: 0, amount: 0 };
    g.qty++;
    g.amount += amount;
    groups.set(e.type, g);
  }
  groups.forEach((g, t) => lines.push({ label: MODULES[t].label, qty: g.qty, amount: Math.round(g.amount) }));

  const mount = MOUNTS[c.mount];
  if (mount.surcharge) lines.push({ label: `Mocowanie: ${mount.label}`, qty: 1, amount: mount.surcharge });

  const net = lines.reduce((s, l) => s + l.amount, 0);
  return { lines, net, low: Math.round((net * 0.88) / 10) * 10, high: Math.round((net * 1.15) / 10) * 10 };
}

export const fmtPLN = (n: number) => new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 }).format(n) + ' zł';
