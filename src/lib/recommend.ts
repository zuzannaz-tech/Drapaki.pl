import type { CatProfile, MountType } from '../data/types';

// ─────────────────────────────────────────────────────────────
//  Rekomendacje konstrukcyjne na podstawie profilu kota.
//  To HEURYSTYKI projektowe, nie obliczenia wytrzymałościowe.
// ─────────────────────────────────────────────────────────────

export interface Recommendations {
  /** waga miarodajna = max(aktualna, docelowa) */
  designWeightKg: number;
  /** szacunkowe obciążenie dynamiczne przy lądowaniu (heurystyka ×4) */
  dynamicLoadKg: number;
  minPlatformW: number;
  minPlatformD: number;
  minHammockW: number;
  minPostDiameter: number;
  maxStepHeight: number;
  minBedDiameter: number;
  minHouseEntry: number;
  recommendedMount: MountType[];
  wantsHammocks: number;
  wantsHides: number;
  notes: string[];
}

export const DEFAULT_PROFILE: CatProfile = {
  name: '',
  breed: 'Europejski krótkowłosy',
  weightKg: 4,
  targetWeightKg: 5,
  ageMonths: 12,
  catCount: 1,
  activity: 'moderate',
  heightPref: 'medium',
  hidingPref: 'medium',
  hammockPref: 'medium',
  spaceUse: 'explorer',
};

export const HANIA_PROFILE: CatProfile = {
  name: 'Hania',
  breed: 'Europejska — czarna szylkretka',
  weightKg: 2,
  targetWeightKg: 2.3,
  ageMonths: 12,
  catCount: 2,
  activity: 'high',
  heightPref: 'medium',
  hidingPref: 'high',
  hammockPref: 'high',
  spaceUse: 'hider',
};

export const SKAZA_PROFILE: CatProfile = {
  name: 'Skaza',
  breed: 'Europejski krótkowłosy',
  weightKg: 4.5, // przykładowa aktualna waga — do uzupełnienia przez właścicielkę
  targetWeightKg: 8,
  ageMonths: 7,
  catCount: 2,
  activity: 'extreme',
  heightPref: 'high',
  hidingPref: 'low',
  hammockPref: 'medium',
  spaceUse: 'climber',
};

const ACT = { calm: 0.8, moderate: 1, high: 1.15, extreme: 1.3 } as const;
const LVL = { low: 0, medium: 1, high: 2 } as const;

export function recommend(p: CatProfile): Recommendations {
  const w = Math.max(p.weightKg, p.targetWeightKg);
  const act = ACT[p.activity];
  const notes: string[] = [];

  // rozmiar kota ~ pierwiastek sześcienny masy (skalowanie objętościowe)
  const size = Math.cbrt(w / 4);
  const minPlatformW = Math.round(36 * size * (p.catCount > 1 ? 1.15 : 1));
  const minPlatformD = Math.round(30 * size);
  const minHammockW = Math.round(36 * size);
  const minPostDiameter = w >= 6 || p.activity === 'extreme' ? 11 : w >= 4 ? 9 : 8;
  const maxStepHeight = Math.round((p.ageMonths > 120 ? 35 : 55) * Math.min(1.25, act) * (w > 7 ? 0.9 : 1));
  const minBedDiameter = Math.round(42 * size * (p.catCount > 1 ? 1.25 : 1));
  const minHouseEntry = Math.round(16 * size);

  const dynamicLoadKg = Math.round(w * 4 * act * p.catCount * 10) / 10;

  const recommendedMount: MountType[] = [];
  if (p.heightPref === 'high' || w >= 6 || p.activity === 'extreme') {
    recommendedMount.push('floor-ceiling', 'hybrid');
    notes.push('Wysoka konstrukcja przy dużej masie/aktywności — zalecane kotwienie do sufitu lub ściany.');
  } else {
    recommendedMount.push('freestanding', 'floor-ceiling');
  }
  if (p.spaceUse === 'climber') recommendedMount.push('wall-system');

  if (p.targetWeightKg > p.weightKg) {
    notes.push(`Projektujemy pod wagę docelową ${p.targetWeightKg} kg (obecnie ${p.weightKg} kg) — konstrukcja „na wyrost”.`);
  }
  if (p.catCount > 1) notes.push(`${p.catCount} koty: elementy mogą być obciążone jednocześnie — szersze platformy i legowiska.`);
  if (p.ageMonths < 10) notes.push('Młody kot: mniejsze przewyższenia, więcej punktów pośrednich.');
  if (p.ageMonths > 120) notes.push('Kot senior: niskie stopnie, rampy, brak długich skoków.');
  if (LVL[p.hidingPref] === 2) notes.push('Silna potrzeba kryjówek — rekomendowany domek z jednym wejściem.');
  if (LVL[p.hammockPref] === 2) notes.push('Miłośnik hamaków — rekomendowane min. 3 hamaki różnego typu.');

  return {
    designWeightKg: w,
    dynamicLoadKg,
    minPlatformW,
    minPlatformD,
    minHammockW,
    minPostDiameter,
    maxStepHeight,
    minBedDiameter,
    minHouseEntry,
    recommendedMount,
    wantsHammocks: 1 + LVL[p.hammockPref] * 1.5,
    wantsHides: LVL[p.hidingPref],
    notes,
  };
}
