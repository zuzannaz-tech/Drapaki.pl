import type { ElementType, MountType } from './types';

// ─────────────────────────────────────────────────────────────
//  Katalog modułów konstrukcyjnych.
//  params — schemat edytowalnych parametrów (generuje UI konfiguratora).
//  basePrice — PLN netto, DANE PRZYKŁADOWE (placeholder do uzupełnienia
//  przez pracownię na podstawie realnych kosztów).
// ─────────────────────────────────────────────────────────────

export interface ParamDef {
  key: 'x' | 'z' | 'y' | 'w' | 'd' | 'h' | 'rot';
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

export interface ModuleDef {
  type: ElementType;
  label: string;
  description: string;
  icon: string;
  basePrice: number;
  defaults: { w: number; d: number; h: number; y: number };
  params: ParamDef[];
  /** element wymaga dwóch słupków */
  needsTwoPosts?: boolean;
  /** element wymaga ściany */
  needsWall?: boolean;
  /** dla kogo szczególnie */
  persona?: 'hania' | 'skaza' | 'both';
}

const pos: ParamDef[] = [
  { key: 'x', label: 'Pozycja X', min: -120, max: 120, step: 1, unit: 'cm' },
  { key: 'z', label: 'Pozycja Z', min: -80, max: 80, step: 1, unit: 'cm' },
];
const yParam: ParamDef = { key: 'y', label: 'Wysokość montażu', min: 0, max: 260, step: 1, unit: 'cm' };
const rot: ParamDef = { key: 'rot', label: 'Obrót', min: -180, max: 180, step: 5, unit: '°' };

export const MODULES: Record<ElementType, ModuleDef> = {
  platform: {
    type: 'platform',
    label: 'Platforma',
    description: 'Lita płyta drewniana na stalowym wsporniku.',
    icon: '▭',
    basePrice: 420,
    defaults: { w: 45, d: 35, h: 3, y: 60 },
    params: [...pos, yParam, { key: 'w', label: 'Szerokość', min: 25, max: 90, step: 1, unit: 'cm' }, { key: 'd', label: 'Głębokość', min: 25, max: 70, step: 1, unit: 'cm' }, rot],
    persona: 'skaza',
  },
  hammock: {
    type: 'hammock',
    label: 'Hamak',
    description: 'Tkanina na metalowej ramie lub rozpięta między słupkami.',
    icon: '◡',
    basePrice: 560,
    defaults: { w: 45, d: 38, h: 12, y: 80 },
    params: [...pos, yParam, { key: 'w', label: 'Szerokość', min: 30, max: 80, step: 1, unit: 'cm' }, { key: 'd', label: 'Głębokość', min: 25, max: 60, step: 1, unit: 'cm' }, rot],
    persona: 'hania',
  },
  house: {
    type: 'house',
    label: 'Domek',
    description: 'Kryjówka z okrągłym wejściem i miękką poduchą.',
    icon: '⌂',
    basePrice: 980,
    defaults: { w: 50, d: 42, h: 38, y: 40 },
    params: [...pos, yParam, { key: 'w', label: 'Szerokość', min: 35, max: 70, step: 1, unit: 'cm' }, { key: 'd', label: 'Głębokość', min: 30, max: 60, step: 1, unit: 'cm' }, { key: 'h', label: 'Wysokość', min: 28, max: 55, step: 1, unit: 'cm' }, rot],
    persona: 'hania',
  },
  tunnel: {
    type: 'tunnel',
    label: 'Tunel',
    description: 'Filcowy tunel na stalowych obręczach.',
    icon: '◯',
    basePrice: 640,
    defaults: { w: 70, d: 28, h: 28, y: 0 },
    params: [...pos, yParam, { key: 'w', label: 'Długość', min: 40, max: 120, step: 1, unit: 'cm' }, { key: 'd', label: 'Średnica', min: 22, max: 40, step: 1, unit: 'cm' }, rot],
    persona: 'both',
  },
  bridge: {
    type: 'bridge',
    label: 'Mostek',
    description: 'Drewniane listwy na stalowych linkach między słupkami.',
    icon: '≡',
    basePrice: 520,
    defaults: { w: 60, d: 22, h: 2, y: 110 },
    params: [yParam, { key: 'd', label: 'Szerokość', min: 15, max: 40, step: 1, unit: 'cm' }],
    needsTwoPosts: true,
    persona: 'skaza',
  },
  ladder: {
    type: 'ladder',
    label: 'Drabinka',
    description: 'Gięta stalowa drabinka ze szczeblami z drewna.',
    icon: '☷',
    basePrice: 380,
    defaults: { w: 30, d: 8, h: 70, y: 0 },
    params: [...pos, yParam, { key: 'h', label: 'Wysokość', min: 40, max: 140, step: 1, unit: 'cm' }, { key: 'w', label: 'Szerokość', min: 20, max: 45, step: 1, unit: 'cm' }, rot],
    persona: 'both',
  },
  bed: {
    type: 'bed',
    label: 'Legowisko',
    description: 'Obszerne, okrągłe legowisko z wysokim rantem.',
    icon: '◉',
    basePrice: 760,
    defaults: { w: 60, d: 60, h: 14, y: 0 },
    params: [...pos, yParam, { key: 'w', label: 'Średnica', min: 40, max: 90, step: 1, unit: 'cm' }],
    persona: 'skaza',
  },
  scratcher: {
    type: 'scratcher',
    label: 'Drapak',
    description: 'Słup lub panel owinięty sizalem.',
    icon: '▥',
    basePrice: 290,
    defaults: { w: 12, d: 12, h: 60, y: 0 },
    params: [...pos, yParam, { key: 'h', label: 'Wysokość', min: 30, max: 120, step: 1, unit: 'cm' }, { key: 'w', label: 'Średnica', min: 8, max: 20, step: 1, unit: 'cm' }],
    persona: 'both',
  },
  shelf: {
    type: 'shelf',
    label: 'Półka ścienna',
    description: 'Półka mocowana do ściany — wymaga weryfikacji rodzaju ściany.',
    icon: '▬',
    basePrice: 340,
    defaults: { w: 50, d: 25, h: 3, y: 120 },
    params: [{ key: 'x', label: 'Pozycja wzdłuż ściany', min: -150, max: 150, step: 1, unit: 'cm' }, yParam, { key: 'w', label: 'Szerokość', min: 30, max: 100, step: 1, unit: 'cm' }, { key: 'd', label: 'Głębokość', min: 18, max: 40, step: 1, unit: 'cm' }],
    needsWall: true,
    persona: 'skaza',
  },
  arc: {
    type: 'arc',
    label: 'Gięty łuk metalowy',
    description: 'Organiczny, gięty element ze stali — rzeźba i uchwyt.',
    icon: '⌒',
    basePrice: 690,
    defaults: { w: 0, d: 0, h: 45, y: 150 },
    params: [yParam, { key: 'h', label: 'Wysokość łuku', min: 15, max: 90, step: 1, unit: 'cm' }],
    needsTwoPosts: true,
    persona: 'both',
  },
};

export const POST_PRICE_PER_CM = 3.2; // DANE PRZYKŁADOWE
export const BASE_PRICE_PER_DM2 = 2.4; // DANE PRZYKŁADOWE

export interface MountDef {
  id: MountType;
  label: string;
  description: string;
  surcharge: number;
}

export const MOUNTS: Record<MountType, MountDef> = {
  freestanding: { id: 'freestanding', label: 'Wolnostojąca', description: 'Stabilność wyłącznie z podstawy i masy własnej.', surcharge: 0 },
  'floor-ceiling': { id: 'floor-ceiling', label: 'Podłoga–sufit', description: 'Słupek rozparty między podłogą a sufitem.', surcharge: 380 },
  wall: { id: 'wall', label: 'Mocowana do ściany', description: 'Konstrukcja kotwiona do ściany nośnej.', surcharge: 260 },
  hybrid: { id: 'hybrid', label: 'Hybrydowa', description: 'Podstawa + kotwienie do ściany i/lub sufitu.', surcharge: 520 },
  'wall-system': { id: 'wall-system', label: 'System ścienny', description: 'Półki i moduły na szynach ściennych.', surcharge: 640 },
};
