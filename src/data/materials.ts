import type { FabricId, MetalId, RopeId, WoodId } from './types';

// ─────────────────────────────────────────────────────────────
//  Katalog materiałów. Parametry PBR są używane przez
//  src/three/materials/MaterialLibrary.ts (proceduralne tekstury).
//  priceFactor — mnożnik ceny (DANE PRZYKŁADOWE, do uzupełnienia).
// ─────────────────────────────────────────────────────────────

export interface WoodDef {
  id: WoodId;
  label: string;
  base: string;
  grain: string;
  roughness: number;
  priceFactor: number;
}

export interface MetalDef {
  id: MetalId;
  label: string;
  color: string;
  roughness: number;
  metalness: number;
  brushed: boolean;
  priceFactor: number;
}

export interface FabricDef {
  id: FabricId;
  label: string;
  color: string;
  sheen: number;
  roughness: number;
  pattern: 'boucle' | 'velvet' | 'weave' | 'leather';
  priceFactor: number;
}

export interface RopeDef {
  id: RopeId;
  label: string;
  color: string;
  stripe: string;
  priceFactor: number;
}

export const WOODS: Record<WoodId, WoodDef> = {
  birch: { id: 'birch', label: 'Brzoza', base: '#d9c29a', grain: '#b89a6c', roughness: 0.55, priceFactor: 1.0 },
  oak: { id: 'oak', label: 'Dąb naturalny', base: '#b88a55', grain: '#8a6236', roughness: 0.5, priceFactor: 1.25 },
  'oak-smoked': { id: 'oak-smoked', label: 'Dąb wędzony', base: '#6e4b2e', grain: '#3f2915', roughness: 0.48, priceFactor: 1.35 },
  walnut: { id: 'walnut', label: 'Orzech amerykański', base: '#5a3a24', grain: '#2e1c10', roughness: 0.42, priceFactor: 1.6 },
  'oak-black': { id: 'oak-black', label: 'Dąb barwiony na czarno', base: '#211b17', grain: '#0b0806', roughness: 0.45, priceFactor: 1.4 },
};

export const METALS: Record<MetalId, MetalDef> = {
  black: { id: 'black', label: 'Stal czarna mat', color: '#1a1a1c', roughness: 0.55, metalness: 0.8, brushed: false, priceFactor: 1.0 },
  brass: { id: 'brass', label: 'Mosiądz szczotkowany', color: '#b5893f', roughness: 0.32, metalness: 1, brushed: true, priceFactor: 1.45 },
  'gold-brushed': { id: 'gold-brushed', label: 'Szczotkowane złoto', color: '#c9a24a', roughness: 0.22, metalness: 1, brushed: true, priceFactor: 1.7 },
  chrome: { id: 'chrome', label: 'Chrom', color: '#d8dadf', roughness: 0.06, metalness: 1, brushed: false, priceFactor: 1.3 },
};

export const FABRICS: Record<FabricId, FabricDef> = {
  'boucle-ivory': { id: 'boucle-ivory', label: 'Bouclé kość słoniowa', color: '#e6dccb', sheen: 0.4, roughness: 0.95, pattern: 'boucle', priceFactor: 1.2 },
  'velvet-graphite': { id: 'velvet-graphite', label: 'Welur grafitowy', color: '#2e2f33', sheen: 1, roughness: 0.8, pattern: 'velvet', priceFactor: 1.15 },
  'wool-camel': { id: 'wool-camel', label: 'Filc wełniany camel', color: '#a77b4f', sheen: 0.2, roughness: 0.95, pattern: 'weave', priceFactor: 1.0 },
  'leather-cognac': { id: 'leather-cognac', label: 'Skóra koniakowa', color: '#7a3f1d', sheen: 0.1, roughness: 0.55, pattern: 'leather', priceFactor: 1.8 },
};

export const ROPES: Record<RopeId, RopeDef> = {
  'sisal-natural': { id: 'sisal-natural', label: 'Sizal naturalny', color: '#c8ad7f', stripe: '#9c8156', priceFactor: 1.0 },
  'sisal-black': { id: 'sisal-black', label: 'Sizal czarny', color: '#26231f', stripe: '#0f0d0b', priceFactor: 1.15 },
  jute: { id: 'jute', label: 'Juta', color: '#a78a5a', stripe: '#7a6239', priceFactor: 0.95 },
};
