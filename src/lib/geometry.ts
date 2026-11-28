import type { Post, StructureConfig, StructureElement } from '../data/types';

export const WALL_Z_OFFSET = 12; // ściana 12 cm za tylną krawędzią podstawy

export function postHeight(p: Post, c: StructureConfig): number {
  return p.toCeiling ? c.ceilingHeight : p.height;
}

export function findPost(c: StructureConfig, id?: string): Post | undefined {
  return id ? c.posts.find((p) => p.id === id) : undefined;
}

export function wallZ(c: StructureConfig): number {
  return -c.base.d / 2 - WALL_Z_OFFSET;
}

export function hasWall(c: StructureConfig): boolean {
  return c.mount === 'wall' || c.mount === 'hybrid' || c.mount === 'wall-system';
}

/** Resolve the actual anchor geometry of two-post elements. */
export function resolveSpan(c: StructureConfig, e: StructureElement) {
  const a = findPost(c, e.postA);
  const b = findPost(c, e.postB);
  if (!a || !b) return null;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  return { a, b, len, mx: (a.x + b.x) / 2, mz: (a.z + b.z) / 2, angle: Math.atan2(dz, dx) };
}

/** Top surface height (cm) a cat can stand / lie on; null if not a perch. */
export function perchTop(e: StructureElement): number | null {
  switch (e.type) {
    case 'platform':
    case 'shelf':
      return e.y + e.h;
    case 'bridge':
      return e.y + 2;
    case 'house':
      return e.y + e.h + 2;
    case 'hammock':
      return e.y - (e.variant === 'between-posts' ? 6 : 4);
    case 'bed':
      return e.y + 6;
    case 'tunnel':
      return e.y + e.d;
    default:
      return null;
  }
}

/** Center position (cm) of the element in structure space. */
export function elementCenter(c: StructureConfig, e: StructureElement): { x: number; z: number } {
  if ((e.type === 'bridge' || e.type === 'arc' || (e.type === 'hammock' && e.variant === 'between-posts')) && e.postA && e.postB) {
    const s = resolveSpan(c, e);
    if (s) return { x: s.mx, z: s.mz };
  }
  if (e.type === 'shelf') return { x: e.x, z: wallZ(c) + e.d / 2 };
  return { x: e.x, z: e.z };
}

export function elementFootprintRadius(c: StructureConfig, e: StructureElement): number {
  if (e.type === 'bridge' || e.type === 'arc') {
    const s = resolveSpan(c, e);
    return s ? s.len / 2 : 30;
  }
  if (e.type === 'hammock' && e.variant === 'between-posts') {
    const s = resolveSpan(c, e);
    return s ? Math.min(s.len / 2, 30) : 22;
  }
  return Math.max(e.w, e.d) / 2;
}
