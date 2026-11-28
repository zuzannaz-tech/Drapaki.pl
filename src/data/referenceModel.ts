import type { StructureConfig } from './types';

// ─────────────────────────────────────────────────────────────
//  PIERWSZY MODEL REFERENCYJNY — projekt opisany przez właścicielkę:
//  • podstawa 50 × 100 cm
//  • trzy pionowe słupki, jeden sięga sufitu (wspinaczka na całej długości)
//  • jeden duży domek
//  • cztery hamaki: dwa między słupkami + dwa innego typu
//  Wszystkie parametry są edytowalne w konfiguratorze.
// ─────────────────────────────────────────────────────────────

export const REFERENCE_MODEL: StructureConfig = {
  name: 'Model referencyjny „Atelier No. 1”',
  mount: 'floor-ceiling',
  base: { w: 100, d: 50, thickness: 4 },
  ceilingHeight: 260,
  posts: [
    { id: 'p1', x: -44, z: 0, height: 115, toCeiling: false, climbable: true, diameter: 9 },
    { id: 'p2', x: 0, z: -2, height: 260, toCeiling: true, climbable: true, diameter: 11 },
    { id: 'p3', x: 44, z: 0, height: 150, toCeiling: false, climbable: true, diameter: 9 },
  ],
  elements: [
    { id: 'house', type: 'house', x: -22, z: 2, y: 4, w: 34, d: 44, h: 36, rot: 0 },
    { id: 'hm1', type: 'hammock', variant: 'between-posts', postA: 'p1', postB: 'p2', x: -22, z: 0, y: 92, w: 44, d: 36, h: 12, rot: 0 },
    { id: 'hm2', type: 'hammock', variant: 'between-posts', postA: 'p2', postB: 'p3', x: 22, z: 0, y: 64, w: 44, d: 36, h: 12, rot: 0 },
    { id: 'hm3', type: 'hammock', variant: 'hoop', postId: 'p3', x: 44, z: 26, y: 118, w: 42, d: 42, h: 14, rot: 0 },
    { id: 'pl1', type: 'platform', postId: 'p3', x: 44, z: 0, y: 150, w: 42, d: 36, h: 3, rot: 0 },
    { id: 'hm4', type: 'hammock', variant: 'sling', postId: 'p2', x: 0, z: -26, y: 182, w: 46, d: 36, h: 14, rot: 0 },
    { id: 'pl2', type: 'platform', postId: 'p2', x: 0, z: 22, y: 215, w: 40, d: 34, h: 3, rot: 0 },
  ],
  materials: { wood: 'oak-smoked', metal: 'brass', fabric: 'boucle-ivory', rope: 'sisal-natural' },
};

export function cloneConfig(c: StructureConfig): StructureConfig {
  return JSON.parse(JSON.stringify(c));
}
