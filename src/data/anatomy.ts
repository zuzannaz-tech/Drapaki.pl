import type { CharacterId } from './types';

// ─────────────────────────────────────────────────────────────
//  Anatomia Hani i Skazy + SPECYFIKACJA SZKIELETU.
//
//  Ten sam szkielet (nazwy, hierarchia, osie) obowiązuje model
//  proceduralny i przyszłe modele GLB. Animator steruje kośćmi
//  po nazwach, więc GLB zgodny ze specyfikacją przejmuje wszystkie
//  zachowania bez zmian w kodzie. Wymagania dla GLB:
//   • jednostki: metry, kot stoi na Y=0, przód = +Z, góra = +Y
//   • pozy spoczynkowe kości z osiami zgodnymi ze światem
//     (kwaternion world ≈ identyczność, tolerancja 15°)
//   • proporcje segmentów w granicach ±25% wartości poniżej
//   • opcjonalne morph targets: blink_L, blink_R, mouth_open, ears_back
// ─────────────────────────────────────────────────────────────

export const TAIL_BONES = 8;

/** [kość, rodzic] — kolejność = kolejność tworzenia */
export const RIG_SPEC: [string, string | null][] = [
  ['Root', null],
  ['Hips', 'Root'],
  ['Spine1', 'Hips'],
  ['Spine2', 'Spine1'],
  ['Chest', 'Spine2'],
  ['Neck', 'Chest'],
  ['Head', 'Neck'],
  ['Jaw', 'Head'],
  ['Ear_L', 'Head'],
  ['Ear_R', 'Head'],
  ['Eye_L', 'Head'],
  ['Eye_R', 'Head'],
  ['UpperArm_L', 'Chest'],
  ['ForeArm_L', 'UpperArm_L'],
  ['Paw_L', 'ForeArm_L'],
  ['UpperArm_R', 'Chest'],
  ['ForeArm_R', 'UpperArm_R'],
  ['Paw_R', 'ForeArm_R'],
  ['Thigh_L', 'Hips'],
  ['Shin_L', 'Thigh_L'],
  ['Foot_L', 'Shin_L'],
  ['Thigh_R', 'Hips'],
  ['Shin_R', 'Thigh_R'],
  ['Foot_R', 'Shin_R'],
  ...Array.from({ length: TAIL_BONES }, (_, i) => [`Tail${i + 1}`, i === 0 ? 'Hips' : `Tail${i}`] as [string, string]),
];

export interface Anatomy {
  /** odległość staw biodrowy → bark (m) */
  bodyLen: number;
  /** wysokość stawu biodrowego / barkowego nad ziemią */
  hipH: number;
  shoulderH: number;
  /** promienie tułowia (przekrój) */
  hipR: number;
  waistR: number;
  chestR: number;
  /** spłaszczenie boczne tułowia (x) i głębokość (y) */
  bodySX: number;
  bodySY: number;
  neckLen: number;
  neckR: number;
  /** głowa: szerokość / wysokość / głębokość (półosie) */
  headW: number;
  headH: number;
  headD: number;
  /** pyszczek: wysunięcie, szerokość */
  muzzle: number;
  muzzleW: number;
  /** policzki (szerokość dolnej części twarzy) */
  cheeks: number;
  earH: number;
  earW: number;
  /** rozstaw uszu (0..1, 1 = po bokach) i odchylenie na zewnątrz (rad) */
  earSpread: number;
  earTilt: number;
  earTuft: number;
  eyeR: number;
  eyeSpread: number;
  legR: number;
  thighR: number;
  pawR: number;
  tailLen: number;
  tailR0: number;
  tailR1: number;
  /** długość futra (m) — długie futro = warstwy „shell” */
  fur: { body: number; ruff: number; tail: number; legs: number; head: number };
}

export const ANATOMY: Record<CharacterId, Anatomy> = {
  // Hania: smukła, długa, delikatna; duże uszy i oczy; krótkie gładkie futro.
  hania: {
    bodyLen: 0.27,
    hipH: 0.19,
    shoulderH: 0.185,
    hipR: 0.043,
    waistR: 0.036,
    chestR: 0.046,
    bodySX: 0.8,
    bodySY: 1.12,
    neckLen: 0.075,
    neckR: 0.026,
    headW: 0.04,
    headH: 0.036,
    headD: 0.04,
    muzzle: 0.016,
    muzzleW: 0.6,
    cheeks: 0.92,
    earH: 0.058,
    earW: 0.046,
    earSpread: 0.62,
    earTilt: 0.32,
    earTuft: 0,
    eyeR: 0.0118,
    eyeSpread: 0.42,
    legR: 0.0105,
    thighR: 0.024,
    pawR: 0.0135,
    tailLen: 0.29,
    tailR0: 0.012,
    tailR1: 0.006,
    fur: { body: 0.002, ruff: 0.002, tail: 0.002, legs: 0.0015, head: 0.0012 },
  },
  // Skaza: większy szkielet, ale objętość głównie z futra; ogromne uszy z pędzelkami.
  skaza: {
    bodyLen: 0.31,
    hipH: 0.205,
    shoulderH: 0.2,
    hipR: 0.05,
    waistR: 0.043,
    chestR: 0.054,
    bodySX: 0.86,
    bodySY: 1.06,
    neckLen: 0.07,
    neckR: 0.032,
    headW: 0.047,
    headH: 0.041,
    headD: 0.044,
    muzzle: 0.02,
    muzzleW: 0.82,
    cheeks: 1.06,
    earH: 0.074,
    earW: 0.05,
    earSpread: 0.52,
    earTilt: 0.16,
    earTuft: 0.026,
    eyeR: 0.0125,
    eyeSpread: 0.44,
    legR: 0.0135,
    thighR: 0.03,
    pawR: 0.02,
    tailLen: 0.31,
    tailR0: 0.016,
    tailR1: 0.011,
    fur: { body: 0.022, ruff: 0.034, tail: 0.04, legs: 0.012, head: 0.008 },
  },
};
