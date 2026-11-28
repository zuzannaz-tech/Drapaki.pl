import type { StructureConfig } from '../../data/types';
import type { Placed, Poi } from './navigation';

// Ekspozycja dodatkowych obiektów w galerii — stałe „eksponaty”
// prezentujące potrzeby Skazy (przestrzeń) i Hani (komfort, kryjówki).

const GRAND_BED: StructureConfig = {
  name: 'Grand Lounge',
  mount: 'freestanding',
  base: { w: 110, d: 110, thickness: 6 },
  ceilingHeight: 260,
  posts: [],
  elements: [
    { id: 'bed', type: 'bed', x: 0, z: 0, y: 6, w: 92, d: 92, h: 14, rot: 0 },
  ],
  materials: { wood: 'walnut', metal: 'gold-brushed', fabric: 'velvet-graphite', rope: 'sisal-black' },
};

const POCKET_POD: StructureConfig = {
  name: 'Pocket Pod',
  mount: 'freestanding',
  base: { w: 70, d: 56, thickness: 4 },
  ceilingHeight: 260,
  posts: [{ id: 'q', x: 24, z: -16, height: 78, toCeiling: false, climbable: true, diameter: 8 }],
  elements: [
    { id: 'pod', type: 'house', x: -10, z: 4, y: 4, w: 36, d: 34, h: 28, rot: 0 },
    { id: 'mini', type: 'hammock', variant: 'hoop', postId: 'q', x: 24, z: 10, y: 52, w: 34, d: 34, h: 12, rot: 0 },
  ],
  materials: { wood: 'birch', metal: 'brass', fabric: 'boucle-ivory', rope: 'sisal-natural' },
};

export const SHOWROOM: Placed[] = [
  { key: 'grand', config: GRAND_BED, offset: [2.7, 0, 1.3], label: 'Grand Lounge' },
  { key: 'pod', config: POCKET_POD, offset: [-2.7, 0, 1.1], label: 'Pocket Pod' },
];

export const MATERIAL_GALLERY_POS: [number, number, number] = [2.6, 0, -1.9];

export const STATIC_POIS: Poi[] = [
  { id: 'grand', label: 'Grand Lounge — legowisko XL', x: 2.7, z: 1.3, y: 0.2, who: 'skaza', perchId: 'grand:bed', camDist: 2.4 },
  { id: 'pod', label: 'Pocket Pod — kryjówka i mini-hamak', x: -2.7, z: 1.1, y: 0.3, who: 'hania', perchId: 'pod:mini', camDist: 2.2 },
  { id: 'materials', label: 'Galeria materiałów', x: MATERIAL_GALLERY_POS[0], z: MATERIAL_GALLERY_POS[2], y: 0.6, who: 'both', camDist: 2.6 },
];
