import type { ModuleFinish } from './collectionMaterials';
// ─────────────────────────────────────────────────────────────
//  KOLEKCJA BOSKA ANOMALIA — rejestr modułów i ich modeli 3D.
//
//  Modele: public/collection/<ID>.glb (HQ, ≤200k trójkątów, tekstury 2048)
//          public/collection/<ID>.lite.glb (≤45k trójkątów, tekstury 1024)
//  Wygenerowane z dostarczonych BA_<ID>_WEB.glb skryptami
//  scripts/lod_glb.mjs + scripts/pack_glb_textures.py (kodowanie
//  atrybutów, materiał i macierz węzła bez zmian).
//
//  GEOMETRIA MOCOWAŃ: zmierzona z siatek (scripts/measure_collection.mjs),
//  w jednostkach modelu (każdy plik jest znormalizowany: najdłuższy
//  wymiar = 1,903 j.).
//
//  SKALA: pliki NIE zawierają rzeczywistych wymiarów. WORK_SCALE to
//  skala ROBOCZA (najdłuższy wymiar modułu ≈ 60 cm) — do zastąpienia
//  danymi technicznymi (pole `dimensionsMm`, obecnie null).
//  Reguły łączenia poniżej są robocze i nie stanowią potwierdzonej
//  kompatybilności.
// ─────────────────────────────────────────────────────────────

export type CollectionId = 'BASE' | 'MODULAR_POST' | 'UNIVERSAL_CONNECTOR' | 'PLATFORM' | 'RUNWAY_BRIDGE' | 'RIBBON' | 'NEST_SLING' | 'NEST_BASKET' | 'CLOUD_REST' | 'HIDEOUT';

/** metry na jednostkę modelu — ROBOCZE (1,903 j. → 0,60 m) */
export const WORK_SCALE = 0.6 / 1.903;

export interface CollectionItem {
  id: CollectionId;
  /** nazwa dostarczonego pliku (null = model niedostarczony) */
  sourceFile: string | null;
  /** czy model da się wczytać (plik kompletny lub odzyskany) */
  available: boolean;
  /** problem z dostarczonym plikiem — pokazywany w interfejsie */
  fileIssue?: string;
  /** moduł rozpinany: drugi koniec wymaga drugiego punktu mocowania (niezweryfikowane) */
  spans?: boolean;
  label: string;
  role: 'axis' | 'side';
  purpose: string;
  /** rzeczywiste wymiary z dokumentacji (brak danych) */
  dimensionsMm: null;
  /** oś: płaszczyzny styku w osi Y (j. modelu) — element spoczywa na `bottom`, następny stoi na `top` */
  axis?: { bottom: number; top: number };
  /** moduł boczny: punkt uchwytu i kierunek, w którym uchwyt wystaje (j. modelu) */
  bracket?: { point: [number, number, number]; dir: [number, number, number] };
  /** łącznik: końce ramion (j. modelu) */
  arms?: [number, number, number][];
}

export const COLLECTION: CollectionItem[] = [
  {
    id: 'BASE',
    sourceFile: 'BA_BASE_WEB.glb',
    available: true,
    label: 'Baza',
    role: 'axis',
    purpose: 'Okrągła podstawa z drewna z centralnym gniazdem — fundament każdej konstrukcji.',
    dimensionsMm: null,
    axis: { bottom: -0.1659, top: 0.1648 },
  },
  {
    id: 'MODULAR_POST',
    sourceFile: 'BA_MODULAR_POST_WEB.glb',
    available: true,
    label: 'Słupek modułowy',
    role: 'axis',
    purpose: 'Słupek owinięty sizalem z mosiężnymi trzpieniami — wspinaczka, drapanie i nośna oś konstrukcji.',
    dimensionsMm: null,
    // korpus (sizal + kołnierze) bez trzpieni: trzpienie wchodzą w gniazda sąsiednich elementów
    axis: { bottom: -0.833, top: 0.833 },
  },
  {
    id: 'UNIVERSAL_CONNECTOR',
    sourceFile: 'BA_UNIVERSAL_CONNECTOR_WEB.glb',
    available: true,
    label: 'Łącznik uniwersalny',
    role: 'axis',
    purpose: 'Czteroramienny węzeł systemu: łączy słupki w osi i przyjmuje moduły boczne na końcach ramion.',
    dimensionsMm: null,
    axis: { bottom: -0.3234, top: 0.3155 },
    arms: [
      [0.9164, -0.0712, 0.0029],
      [-0.0104, -0.0572, 0.919],
      [-0.9099, -0.0866, 0.0089],
      [-0.0044, -0.0612, -0.9117],
    ],
  },
  {
    id: 'PLATFORM',
    sourceFile: 'BA_PLATFORM_WALL_BED_WEB.glb',
    available: false,
    fileIssue: 'Plik dotarł niekompletny (1,9 MB i 7,3 MB z 27,0 MB) — brak geometrii i tekstur. Prześlij plik ponownie.',
    label: 'Platform',
    role: 'side',
    purpose: 'Płaska platforma do obserwacji i odpoczynku.',
    dimensionsMm: null,
  },
  {
    id: 'RUNWAY_BRIDGE',
    sourceFile: 'BA_RUNWAY_BRIDGE_WEB.glb',
    available: true,
    fileIssue: 'Plik dotarł niekompletny (15,5 MB z 20,1 MB): geometria i tekstura koloru są kompletne, brak mapy normalnych i mapy chropowatości. Wersja tymczasowa — prześlij plik ponownie.',
    spans: true,
    label: 'Runway Bridge',
    role: 'side',
    purpose: 'Drabinkowe przejście z podestami na obu końcach — łączy dwa punkty konstrukcji.',
    dimensionsMm: null,
    bracket: { point: [-0.9195, 0.0172, -0.022], dir: [-1, 0, 0] },
  },
  {
    id: 'RIBBON',
    sourceFile: 'BA_RIBBON_CURVED_PERCH_WEB.glb',
    available: true,
    spans: true,
    label: 'Ribbon',
    role: 'side',
    purpose: 'Falista deska z sizalem z uchwytami na obu końcach — organiczna rampa do wspinania i drapania.',
    dimensionsMm: null,
    bracket: { point: [-0.9206, 0.1366, 0.0047], dir: [-1, 0, 0] },
  },
  {
    id: 'NEST_SLING',
    sourceFile: 'BA_NEST_SLING_WEB.glb',
    available: true,
    label: 'Hamak',
    role: 'side',
    purpose: 'Tkanina rozpięta na giętej ramie, mocowana jednym uchwytem do ramienia łącznika.',
    dimensionsMm: null,
    bracket: { point: [-0.9171, 0.1121, 0.0684], dir: [-1, 0, 0] },
  },
  {
    id: 'NEST_BASKET',
    sourceFile: 'BA_NEST_BASKET_WEB.glb',
    available: true,
    label: 'Kosz-legowisko',
    role: 'side',
    purpose: 'Głęboka misa z miękkim wkładem — otulające legowisko na wysokości.',
    dimensionsMm: null,
    bracket: { point: [0.038, 0.0896, -0.8847], dir: [0, 0, -1] },
  },
  {
    id: 'CLOUD_REST',
    sourceFile: 'BA_CLOUD_REST_WEB.glb',
    available: true,
    label: 'Chmura',
    role: 'side',
    purpose: 'Szerokie, płaskie miejsce do odpoczynku z wysokim oparciem.',
    dimensionsMm: null,
    bracket: { point: [0.8995, -0.0013, 0.1013], dir: [1, 0, 0] },
  },
  {
    id: 'HIDEOUT',
    sourceFile: 'BA_HIDEOUT_WEB.glb',
    available: true,
    label: 'Kryjówka',
    role: 'axis',
    purpose: 'Zamknięta, ażurowa kula z listew z poduchą — schronienie z widokiem na świat.',
    dimensionsMm: null,
    axis: { bottom: -0.9519, top: 0.9517 },
  },
];

export const ITEM = Object.fromEntries(COLLECTION.map((i) => [i.id, i])) as Record<CollectionId, CollectionItem>;
export const hasModel = (id: CollectionId) => ITEM[id].available;

const asJson = import.meta.env.VITE_MODEL_FORMAT === 'gltf-json';
// VITE_COLLECTION_LITE=1 → always the light LOD (hosts with upload limits, e.g. the private preview)
const liteOnly = import.meta.env.VITE_COLLECTION_LITE === '1';
export const collectionUrl = (id: CollectionId, hq: boolean) => `${import.meta.env.BASE_URL}collection/${id}${hq && !liteOnly ? '' : '.lite'}${asJson ? '.gltf.json' : '.glb'}`;

// ── assembly (working connection rules) ─────────────────────
export interface AxisNode {
  uid: string;
  id: CollectionId;
  /** obrót w osi pionowej, krok 45° */
  rot: number;
  /** wykończenie powierzchni (brak = oryginał z modelu) */
  finish?: ModuleFinish;
}
export interface SideNode {
  uid: string;
  id: CollectionId;
  /** uid łącznika i numer ramienia (0..3) */
  connector: string;
  arm: number;
  finish?: ModuleFinish;
}
export interface Assembly {
  axis: AxisNode[];
  side: SideNode[];
}

export const DEFAULT_ASSEMBLY: Assembly = {
  axis: [
    { uid: 'a1', id: 'BASE', rot: 0 },
    { uid: 'a2', id: 'MODULAR_POST', rot: 0 },
    { uid: 'a3', id: 'UNIVERSAL_CONNECTOR', rot: 0 },
    { uid: 'a4', id: 'MODULAR_POST', rot: 0 },
    { uid: 'a5', id: 'UNIVERSAL_CONNECTOR', rot: 45 },
    { uid: 'a6', id: 'MODULAR_POST', rot: 0 },
    { uid: 'a7', id: 'HIDEOUT', rot: 0 },
  ],
  side: [
    { uid: 's1', id: 'NEST_SLING', connector: 'a3', arm: 0 },
    { uid: 's2', id: 'CLOUD_REST', connector: 'a3', arm: 2 },
    { uid: 's3', id: 'NEST_BASKET', connector: 'a5', arm: 1 },
  ],
};

export interface Placement {
  uid: string;
  id: CollectionId;
  position: [number, number, number];
  rotationY: number;
}

const deg = Math.PI / 180;
const yawOf = (x: number, z: number) => Math.atan2(x, z);
const rotY = (p: [number, number, number], a: number): [number, number, number] => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];

/** Rozmieszczenie modułów (metry) wg roboczych reguł: oś pionowa + moduły na ramionach łączników. */
export function layout(a: Assembly): Placement[] {
  const S = WORK_SCALE;
  const out: Placement[] = [];
  const conn: Record<string, { y: number; rot: number }> = {};
  let top = 0;
  a.axis.forEach((n, i) => {
    const ax = ITEM[n.id].axis!;
    const y = (i === 0 ? 0 : top) - ax.bottom * S;
    out.push({
      uid: n.uid,
      id: n.id,
      position: [0, y, 0],
      rotationY: n.rot * deg,
    });
    if (n.id === 'UNIVERSAL_CONNECTOR') conn[n.uid] = { y, rot: n.rot * deg };
    top = y + ax.top * S;
  });
  for (const s of a.side) {
    const c = conn[s.connector];
    const it = ITEM[s.id];
    if (!c || !it.bracket) continue;
    const arm = rotY(ITEM.UNIVERSAL_CONNECTOR.arms![s.arm], c.rot);
    const armDir: [number, number, number] = [arm[0], 0, arm[2]];
    // bracket must point back toward the connector's axis
    const yaw = yawOf(-armDir[0], -armDir[2]) - yawOf(it.bracket.dir[0], it.bracket.dir[2]);
    const b = rotY(it.bracket.point, yaw);
    out.push({
      uid: s.uid,
      id: s.id,
      position: [arm[0] * S - b[0] * S, c.y + arm[1] * S - b[1] * S, arm[2] * S - b[2] * S],
      rotationY: yaw,
    });
  }
  return out;
}

/** wysokość konstrukcji (m, skala robocza) — do kadrowania kamery */
export function assemblyHeight(a: Assembly): number {
  let top = 0;
  for (const p of layout(a)) {
    const it = ITEM[p.id];
    if (it.axis) top = Math.max(top, p.position[1] + it.axis.top * WORK_SCALE);
  }
  return top;
}

export interface AssemblyIssue {
  level: 'error' | 'info';
  text: string;
}

/** Kontrola zgodności z roboczymi regułami (nie jest weryfikacją techniczną). */
export function checkAssembly(a: Assembly): AssemblyIssue[] {
  const out: AssemblyIssue[] = [];
  if (a.axis[0]?.id !== 'BASE')
    out.push({
      level: 'error',
      text: 'Konstrukcja powinna zaczynać się od Bazy.',
    });
  if (a.axis.filter((n) => n.id === 'BASE').length > 1)
    out.push({
      level: 'error',
      text: 'Baza może wystąpić tylko raz, na dole.',
    });
  const hideIdx = a.axis.findIndex((n) => n.id === 'HIDEOUT');
  if (hideIdx >= 0 && hideIdx !== a.axis.length - 1)
    out.push({
      level: 'info',
      text: 'Kryjówka nie jest na szczycie osi — sposób mocowania elementów nad nią wymaga potwierdzenia.',
    });
  a.axis.forEach((n, i) => {
    const prev = a.axis[i - 1];
    if (prev && prev.id === n.id && n.id !== 'MODULAR_POST')
      out.push({
        level: 'info',
        text: `Dwa elementy „${ITEM[n.id].label}” bezpośrednio na sobie — niestandardowe zestawienie.`,
      });
  });
  const used = new Set<string>();
  for (const s of a.side) {
    const k = `${s.connector}:${s.arm}`;
    if (used.has(k))
      out.push({
        level: 'error',
        text: `Ramię łącznika zajęte przez więcej niż jeden moduł.`,
      });
    used.add(k);
    if (!a.axis.some((n) => n.uid === s.connector))
      out.push({
        level: 'error',
        text: `${ITEM[s.id].label}: brak łącznika do zamocowania.`,
      });
  }
  for (const id of new Set(a.side.map((s) => s.id))) {
    if (ITEM[id].spans) out.push({ level: 'info', text: `${ITEM[id].label}: zamocowany jednym końcem do ramienia łącznika — mocowanie drugiego końca wymaga weryfikacji.` });
  }
  out.push({
    level: 'info',
    text: 'Wymiary i kompatybilność są robocze — pliki modeli nie zawierają danych technicznych.',
  });
  return out;
}
