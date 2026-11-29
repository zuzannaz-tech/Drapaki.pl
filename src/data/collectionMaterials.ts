import type { CollectionId } from './collection';

// ─────────────────────────────────────────────────────────────
//  SYSTEM MATERIAŁÓW KOLEKCJI (PBR)
//
//  Modele mają jeden wypalony materiał na całość, dlatego powierzchnie
//  rozróżniamy maskami w przestrzeni UV (public/collection/masks/<ID>.png,
//  R = drewno, G = tkanina / strefa do drapania, B = metal), wyliczonymi
//  z oryginalnych tekstur skryptem scripts/surface_masks.py.
//
//  Zmiana materiału NIE zastępuje tekstury jednolitym kolorem: shader
//  przemnaża nowy kolor przez względną jasność oryginalnej tekstury
//  (luminancja / średnia luminancja powierzchni), więc słoje, splot
//  i włókna zostają. Mapy normalnych i UV są nietknięte.
//
//  Ograniczenie: maski są automatyczne — na granicach drobnych wysp UV
//  możliwe są niewielkie niedokładności. Idealny podział dadzą osobne
//  materiały w plikach źródłowych.
// ─────────────────────────────────────────────────────────────

export type Surface = 'wood' | 'soft' | 'metal';
export type SoftKind = 'fabric' | 'scratch';
export type MaterialGroup = 'wood' | 'metal' | 'fabric' | 'scratch';

export interface FinishDef {
  id: string;
  group: MaterialGroup;
  label: string;
  /** docelowy kolor (sRGB) — modulowany detalem oryginalnej tekstury */
  color: string;
  roughness: number;
  metalness: number;
}

export const FINISHES: FinishDef[] = [
  { id: 'oak-light', group: 'wood', label: 'Naturalny jasny dąb', color: '#d9bc90', roughness: 0.55, metalness: 0 },
  { id: 'oak-warm', group: 'wood', label: 'Ciepły dąb', color: '#b47d47', roughness: 0.5, metalness: 0 },
  { id: 'walnut', group: 'wood', label: 'Ciemny orzech', color: '#5a3a25', roughness: 0.45, metalness: 0 },
  { id: 'black-matte', group: 'metal', label: 'Czarny mat', color: '#1c1c1e', roughness: 0.55, metalness: 0.8 },
  { id: 'brass-brushed', group: 'metal', label: 'Szczotkowany mosiądz', color: '#b9893f', roughness: 0.32, metalness: 1 },
  { id: 'boucle-cream', group: 'fabric', label: 'Kremowe bouclé', color: '#ede4d4', roughness: 0.95, metalness: 0 },
  { id: 'beige-warm', group: 'fabric', label: 'Ciepły beż', color: '#cfb497', roughness: 0.92, metalness: 0 },
  { id: 'plush-soft', group: 'fabric', label: 'Miękki plusz', color: '#a99686', roughness: 0.85, metalness: 0 },
  { id: 'sisal-natural', group: 'scratch', label: 'Naturalny sizal', color: '#ceb58b', roughness: 0.95, metalness: 0 },
  { id: 'sisal-dark', group: 'scratch', label: 'Ciemniejszy sizal', color: '#8d7657', roughness: 0.95, metalness: 0 },
  { id: 'rope', group: 'scratch', label: 'Sznur', color: '#baa37d', roughness: 0.9, metalness: 0 },
  { id: 'felt', group: 'scratch', label: 'Filc', color: '#7e7367', roughness: 0.98, metalness: 0 },
];

export const FINISH = Object.fromEntries(FINISHES.map((f) => [f.id, f])) as Record<string, FinishDef>;

export interface ModuleSurfaces {
  wood?: { mean: number };
  soft?: { mean: number; kind: SoftKind };
  metal?: { mean: number };
}

/** powierzchnie modułów: pokrycie maski > 1,5 %; średnia luminancja (liniowa) z scripts/surface_masks.py */
export const MODULE_SURFACES: Partial<Record<CollectionId, ModuleSurfaces>> = {
  BASE: { wood: { mean: 0.3411 }, metal: { mean: 0.3164 } },
  MODULAR_POST: { wood: { mean: 0.3122 }, soft: { mean: 0.5494, kind: 'scratch' }, metal: { mean: 0.468 } },
  UNIVERSAL_CONNECTOR: { wood: { mean: 0.3146 }, metal: { mean: 0.1763 } },
  NEST_SLING: { wood: { mean: 0.284 }, soft: { mean: 0.541, kind: 'fabric' }, metal: { mean: 0.3021 } },
  NEST_BASKET: { wood: { mean: 0.2206 }, soft: { mean: 0.5299, kind: 'fabric' }, metal: { mean: 0.5712 } },
  CLOUD_REST: { wood: { mean: 0.289 }, soft: { mean: 0.6006, kind: 'fabric' } },
  HIDEOUT: { wood: { mean: 0.2768 }, soft: { mean: 0.6251, kind: 'fabric' } },
  // RIBBON: maska z geometrii: górna powierzchnia = sizal (jak w oryginalnym renderze), boki i spód = drewno — scripts/mask_islands.py RIBBON 4 --soft-up 0.35
  RIBBON: { wood: { mean: 0.3218 }, soft: { mean: 0.4062, kind: 'scratch' }, metal: { mean: 0.3217 } },
};

/** moduły bez wiarygodnego podziału powierzchni — zmiana materiału wyłączona, z wyjaśnieniem */
export const MATERIALS_UNAVAILABLE: Partial<Record<CollectionId, string>> = {
  RUNWAY_BRIDGE:
    'Zmiana materiałów jest wyłączona: plik modelu dotarł bez map normalnych i chropowatości, a tekstura koloru jest jednolicie beżowa — nie da się wiarygodnie rozdzielić drewna od powierzchni do drapania. Wymaga pełnego pliku.',
  PLATFORM: 'Plik modelu jest niekompletny — materiały będą dostępne po otrzymaniu pełnego pliku.',
};

export const SURFACE_LABEL = (s: Surface, kind?: SoftKind) => (s === 'wood' ? 'Drewno' : s === 'metal' ? 'Metal' : kind === 'scratch' ? 'Powierzchnia do drapania' : 'Tkanina');
export const SURFACE_GROUP = (s: Surface, kind?: SoftKind): MaterialGroup => (s === 'wood' ? 'wood' : s === 'metal' ? 'metal' : (kind ?? 'fabric'));

/** wybór materiałów jednego modułu (brak klucza = oryginalne wykończenie z modelu) */
export type ModuleFinish = Partial<Record<Surface, string>>;
