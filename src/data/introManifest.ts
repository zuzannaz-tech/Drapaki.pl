// ─────────────────────────────────────────────────────────────
//  Filmowe intro BOSKA ANOMALIA — manifest sekwencji.
//  Kolejność odtwarzania = kolejność tablicy (nie nazwy plików).
//  Pliki w public/intro/ są nienaruszonymi oryginałami.
//
//  transitionIn opisuje wejście klipu na poprzedni:
//   • 'cut'  — start w chwili końca poprzedniego (ostatnia klatka
//              poprzedniego zostaje na ekranie, aż nowy ma pierwszą klatkę)
//   • 'fade' — przenikanie przez `duration` s przed końcem poprzedniego
//   • match  — korekta kadru: klip startuje w tej skali/przesunięciu
//              (zmierzone na styku klatek) i płynnie wraca do 1:1
//              w `settle` s — kontynuacja ruchu kamery zamiast skoku.
// ─────────────────────────────────────────────────────────────

export interface IntroClip {
  id: string;
  src: string;
  aspect: '16:9' | '1:1';
  /** opis sceny (dla zespołu; nie jest wyświetlany) */
  note: string;
  transitionIn: {
    type: 'cut' | 'fade';
    duration?: number;
    match?: { scale: number; x: number; y: number; settle: number };
  };
}

export const INTRO_CLIPS: IntroClip[] = [
  {
    id: 'intro_01',
    src: 'intro/1000104657.mp4',
    aspect: '1:1',
    note: 'Ciemność, światło, centralny podest (960×960, 4,04 s).',
    transitionIn: { type: 'cut' },
  },
  {
    id: 'intro_02',
    src: 'intro/1000104653.mp4',
    aspect: '16:9',
    note: 'Szerszy widok — platforma rozwija się architektonicznie (4,04 s). Inny kadr niż 01 → przenikanie w ciemności.',
    transitionIn: { type: 'fade', duration: 0.9 },
  },
  {
    id: 'intro_03',
    src: 'intro/1000104650.mp4',
    aspect: '16:9',
    note: 'Pojawiają się elementy kolekcji (4,04 s). Styk z 02 niemal identyczny (różnica skali 1 %).',
    transitionIn: { type: 'cut', match: { scale: 1.01, x: 0, y: 0, settle: 0.6 } },
  },
  {
    id: 'intro_04',
    src: 'intro/1000104647.mp4',
    aspect: '16:9',
    note: 'Kolekcja kompletna (5,06 s). Kadr startowy przybliżony o 4 % i przesunięty — korekta zamiast przenikania (unika podwójnych mebli).',
    transitionIn: { type: 'cut', match: { scale: 1.04, x: 1.25, y: 2.22, settle: 1.4 } },
  },
  {
    id: 'intro_05',
    src: 'intro/1000104646.mp4',
    aspect: '16:9',
    note: 'Finał: dwa boczne podesty i światło (5,09 s). Ostatnia klatka zostaje na ekranie.',
    transitionIn: { type: 'cut', match: { scale: 1.02, x: 0, y: 0, settle: 0.8 } },
  },
];

/**
 * Punkty pod Hanię i Skazę (etap 2): środek górnej płaszczyzny podestów
 * w ostatniej klatce intro_05, we współrzędnych kadru 16:9 (0..1).
 * width = szerokość blatu podestu jako ułamek szerokości kadru.
 */
export const PEDESTAL_ANCHORS = {
  left: { x: 0.175, y: 0.617, width: 0.25 },
  right: { x: 0.816, y: 0.617, width: 0.253 },
} as const;

/** Przelicza kotwicę kadru na piksele ekranu (kadr 16:9 = element #film-stage). */
export function anchorToScreen(a: { x: number; y: number; width: number }) {
  const el = document.getElementById('film-stage');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + a.x * r.width, y: r.top + a.y * r.height, width: a.width * r.width };
}
