import type { CharacterId } from './types';

// ─────────────────────────────────────────────────────────────
//  Rejestr modeli 3D Hani i Skazy (dostarczone GLB).
//  Oryginały: Hania_optimized.glb, Skaza_optimized.glb (Blender glTF I/O).
//  public/models/*.glb — ta sama geometria, tekstury przekodowane
//  skryptem scripts/pack_glb_textures.py (HQ: 2048/2048/1024, Lite: 1024).
//
//  Stan modeli (audyt): 1 siatka, 1 materiał PBR (kolor + normal +
//  metallic-roughness), BRAK szkieletu, animacji i morph targets,
//  brak osobnych części (głowa/uszy/ogon). Modele są znormalizowane
//  do ~±1 jednostki — skala realna ustawiana jest tutaj (heightM).
// ─────────────────────────────────────────────────────────────

export interface CatAsset {
  id: CharacterId;
  hq: string;
  lite: string;
  source: string;
  rigged: false;
  animations: string[];
  /** wysokość do czubków uszu w metrach (Hania mniejsza i delikatniejsza) */
  heightM: number;
  /** obrót w osi Y na podeście (rad) — bez lustrzanego odbicia, by nie przenosić znaczeń */
  yaw: number;
  /** rytm oddechu (Hz) — jedyny ruch, na jaki pozwala statyczny model */
  breathHz: number;
}

export const CAT_ASSETS: Record<CharacterId, CatAsset> = {
  hania: {
    id: 'hania',
    hq: 'models/hania.glb',
    lite: 'models/hania.lite.glb',
    source: 'Hania_optimized.glb',
    rigged: false,
    animations: [],
    heightM: 0.29,
    yaw: 0.35,
    breathHz: 0.26,
  },
  skaza: {
    id: 'skaza',
    hq: 'models/skaza.glb',
    lite: 'models/skaza.lite.glb',
    source: 'Skaza_optimized.glb',
    rigged: false,
    animations: [],
    heightM: 0.36,
    yaw: -0.4,
    breathHz: 0.34,
  },
};

// VITE_MODEL_FORMAT=gltf-json → the same models as self-contained glTF JSON (hosts without .glb support)
const asJson = import.meta.env.VITE_MODEL_FORMAT === 'gltf-json';
export const catModelUrl = (id: CharacterId, hq: boolean) => {
  const p = hq ? CAT_ASSETS[id].hq : CAT_ASSETS[id].lite;
  return import.meta.env.BASE_URL + (asJson ? p.replace(/\.glb$/, '.gltf.json') : p);
};
