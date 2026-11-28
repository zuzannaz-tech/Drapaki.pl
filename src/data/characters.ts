import type { CharacterId } from './types';

// ─────────────────────────────────────────────────────────────
//  HANIA & SKAZA — gospodarze świata.
//
//  WYGLĄD 3D: obecne modele są PROCEDURALNYMI ZASTĘPNIKAMI
//  (src/three/characters/ProceduralCat.tsx). Nie są wierną kopią
//  wyglądu kotów. Aby podmienić na autentyczny model:
//    1. umieść plik .glb w public/models/ (np. hania.glb),
//    2. ustaw model.gltfUrl poniżej (np. '/models/hania.glb'),
//    3. opcjonalnie nazwij klipy animacji: idle, walk, jump, sit, sniff.
//  Komponent CatAvatar automatycznie przełączy się na GLTF.
// ─────────────────────────────────────────────────────────────

export interface CharacterDef {
  id: CharacterId;
  name: string;
  tagline: string;
  facts: string[];
  /** fakty, których NIE wolno przedstawiać jako aktualne */
  notes: string[];
  showcases: string[];
  accent: string;
  /** warstwy futra (shell fur) — HQ / Lite; 0 = futro krótkie bez warstw */
  furShells: { hq: number; lite: number };
  /**
   * Specyfikacja charakteru → animacji i zachowań (stała dla wszystkich etapów).
   * gait: postawa i rytm chodu używane przez animator.
   * behaviours: zachowania do zaimplementowania w etapie autonomii.
   */
  personality: {
    archetype: string;
    gait: { headCarry: number; tailCarry: number; cadence: number; bounce: number; stepLift: number };
    traits: string[];
    behaviours: string[];
    /** dodatek pokazywany WYŁĄCZNIE na ekranie wyboru (nie jest częścią wyglądu) */
    accessory: 'tiara' | 'bowtie';
  };
  walkSpeed: number;
  runSpeed: number;
  /** maks. przewyższenie skoku w świecie gry, m */
  jumpReach: number;
  coat: {
    kind: 'tortoiseshell' | 'placeholder';
    base: string;
    patches: string[];
    eye: string;
    /** czy kolorystyka jest potwierdzona zdjęciami */
    verified: boolean;
  };
  model: { gltfUrl: string | null };
  lines: {
    greet: string[];
    idle: string[];
    tour: string[];
    configure: string[];
    materials: string[];
    proposals: string[];
    quote: string[];
    warn: string[];
  };
}

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  hania: {
    id: 'hania',
    name: 'Hania',
    tagline: 'Mała szefowa. Wielkie zdanie.',
    facts: [
      'Czarna szylkretowa kotka',
      'ok. 2 kg — wersja kieszonkowa',
      'Ma rok, wygląda na pół',
      'Bliskość? Tylko na jej warunkach',
    ],
    notes: [],
    showcases: ['komfort', 'małe przestrzenie', 'hamaki', 'kryjówki', 'detale'],
    accent: '#c27a3a',
    furShells: { hq: 0, lite: 0 },
    personality: {
      archetype: 'Mała arystokratka',
      gait: { headCarry: 0.22, tailCarry: 0.35, cadence: 0.85, bounce: 0.4, stepLift: 1.15 },
      traits: ['gracja, głowa wysoko', 'duma, niezależność, klasa', 'najpierw obserwuje, potem decyduje', 'ostrożna, ale nie niezdarna'],
      behaviours: [
        'zatrzymuje się i obserwuje element przed wejściem',
        'testuje łapką krawędź przed skokiem',
        'rzadko: źle ocenia odległość / łapka za daleko / traci równowagę → komiczna wpadka',
        'po wpadce natychmiast wraca do królewskiej postawy (siad, wylizanie łapki, głowa w górę)',
        'na zaczepki Skazy: spojrzenie z dezaprobatą, odejście wyżej',
      ],
      accessory: 'tiara',
    },
    walkSpeed: 1.0,
    runSpeed: 2.3,
    jumpReach: 1.05,
    coat: {
      kind: 'tortoiseshell',
      base: '#0d0b0a',
      patches: ['#5a2a12', '#8a4a1e', '#2a1408'],
      eye: '#d9a640',
      verified: false,
    },
    model: { gltfUrl: null },
    lines: {
      greet: [
        'Hania. Szefowa. Proszę nie dotykać bez umówienia.',
        'Oprowadzę cię. Ale to ja wybieram tempo.',
      ],
      idle: [
        'Stoisz. Ja też stoję. Ktoś musi zacząć.',
        'Słyszałam lodówkę. Nieważne. Skup się.',
        'Skaza znowu coś zjadł. Nie pytaj.',
      ],
      tour: [
        'Ten hamak? Wstępnie zatwierdzony.',
        'Domek z jednym wejściem. Strategicznie słusznie.',
        'Za duże. Dla mnie wszystko jest za duże. I dobrze.',
        'Tu się da schować. Odnotowuję.',
      ],
      configure: [
        'Dodaj hamak. Nie, drugi też. Ja tu rządzę.',
        'Mniejsze odstępy, proszę. Mam krótkie nogi i długie ambicje.',
      ],
      materials: [
        'Bouclé. Miękkie. Moje.',
        'Mosiądz pasuje do moich oczu. Przypadek? Nie sądzę.',
      ],
      proposals: ['Pięć projektów. Wybiorę. Ty zapłacisz.'],
      quote: ['Wysyłamy? Dobrze. Ale jak przyjdzie karton — karton jest mój.'],
      warn: ['Hola. To się nie trzyma. Nawet ja to widzę.'],
    },
  },
  skaza: {
    id: 'skaza',
    name: 'Skaza',
    tagline: 'Energia labradora w kocim ciele.',
    facts: [
      'Młody, odważny, wszędobylski',
      'Już większy od Hani — i wciąż rośnie',
      'Żarłok, przylepa, rozrabiaka',
      'Kocha Hanię. Zdanie ma własne.',
    ],
    notes: ['Docelowa waga ok. 8 kg to PROGNOZA — nie aktualna waga.'],
    showcases: ['przestrzeń', 'wspinanie', 'stabilność', 'duże platformy', 'szerokie przejścia', 'obszerne legowiska'],
    accent: '#c9a24a',
    furShells: { hq: 12, lite: 5 },
    personality: {
      archetype: 'Koci labrador',
      gait: { headCarry: -0.05, tailCarry: 0.95, cadence: 1.15, bounce: 1.6, stepLift: 1.0 },
      traits: ['wszędzie i szybko', 'ciekawski, impulsywny, kontaktowy', 'żarłok', 'odważny i inteligentny — entuzjazm wyprzedza rozsądek'],
      behaviours: [
        'biega zamiast chodzić, wpada na nowe elementy jako pierwszy',
        'wszędzie zagląda, wskakuje bez długiego namysłu',
        'reaguje na jedzenie sprintem; po jedzeniu może zostać mały ślad na pyszczku',
        'zaczepia Hanię łapą, podąża za nią, czasem kładzie się obok',
        'nigdy nie jest głupkowaty — szybko się uczy i ponawia skok poprawnie',
      ],
      accessory: 'bowtie',
    },
    walkSpeed: 1.35,
    runSpeed: 3.4,
    jumpReach: 1.35,
    coat: {
      // UWAGA: umaszczenie Skazy nie zostało opisane — neutralny placeholder.
      // Uzupełnić na podstawie fotografii właścicielki.
      kind: 'placeholder',
      base: '#4a4642',
      patches: ['#5c5752', '#3a3733'],
      eye: '#b9c46a',
      verified: false,
    },
    model: { gltfUrl: null },
    lines: {
      greet: [
        'CZEŚĆ! To wszystko dla mnie?! Sprawdzam wszystko!',
        'Hania mówi, żebym był grzeczny. Będę! Mniej więcej.',
      ],
      idle: [
        'Czy tu gdzieś jest jedzenie? Pytam dla kolegi.',
        'Idziemy? Idziemy! Gdzie idziemy?',
        'Hania na mnie patrzy. Udaję, że nie widzę.',
      ],
      tour: [
        'Platforma: stoi. Ja: stoję. Sukces!',
        'To legowisko jest ogromne. Jeszcze urosnę, więc idealnie.',
        'Słupek do sufitu?! Wchodzę. Nie pytam.',
        'Szerokie przejście. Mogę biec. BIEGNĘ.',
      ],
      configure: [
        'Większa platforma! Jeszcze większa! Dla przyszłego mnie!',
        'Mostek. Potrzebuję mostka. Do Hani.',
      ],
      materials: ['Orzech? Brzmi jak jedzenie. Biorę.', 'Czarny metal. Wyglądam przy nim groźnie. Prawda?'],
      proposals: ['Wszystkie pięć! Dlaczego nie wszystkie pięć?'],
      quote: ['Wysyłamy?! Czy to znaczy, że niedługo przyjdzie? JUTRO?'],
      warn: ['Ej, to się chwieje. A ja skaczę mocno.'],
    },
  },
};

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
