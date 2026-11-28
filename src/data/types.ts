// ─────────────────────────────────────────────────────────────
//  Domain model — wszystkie wymiary konstrukcji w CENTYMETRACH.
//  Renderer 3D przelicza na metry (cm / 100).
// ─────────────────────────────────────────────────────────────

export type CharacterId = 'hania' | 'skaza';

export type MountType = 'freestanding' | 'floor-ceiling' | 'wall' | 'hybrid' | 'wall-system';

export type ElementType =
  | 'platform'
  | 'hammock'
  | 'house'
  | 'tunnel'
  | 'bridge'
  | 'ladder'
  | 'bed'
  | 'scratcher'
  | 'shelf'
  | 'arc';

export type HammockVariant = 'between-posts' | 'hoop' | 'sling';

export interface Post {
  id: string;
  /** pozycja względem środka podstawy, cm */
  x: number;
  z: number;
  /** wysokość słupka, cm (ignorowana gdy toCeiling) */
  height: number;
  toCeiling: boolean;
  /** owinięty sznurem — można się wspinać na całej długości */
  climbable: boolean;
  /** średnica, cm */
  diameter: number;
}

export interface StructureElement {
  id: string;
  type: ElementType;
  /** wysokość montażu (spód elementu), cm */
  y: number;
  x: number;
  z: number;
  /** szerokość / długość, cm */
  w: number;
  /** głębokość, cm */
  d: number;
  /** wysokość własna (domek, drapak), cm */
  h: number;
  /** obrót wokół osi Y, stopnie */
  rot: number;
  /** element mocowany do słupka (id) */
  postId?: string;
  /** hamak / mostek / łuk rozpięty między dwoma słupkami */
  postA?: string;
  postB?: string;
  variant?: HammockVariant;
}

export type WoodId = 'birch' | 'oak' | 'walnut' | 'oak-smoked' | 'oak-black';
export type MetalId = 'black' | 'brass' | 'gold-brushed' | 'chrome';
export type FabricId = 'boucle-ivory' | 'velvet-graphite' | 'wool-camel' | 'leather-cognac';
export type RopeId = 'sisal-natural' | 'sisal-black' | 'jute';

export interface MaterialSelection {
  wood: WoodId;
  metal: MetalId;
  fabric: FabricId;
  rope: RopeId;
}

export interface StructureConfig {
  name: string;
  mount: MountType;
  base: { w: number; d: number; thickness: number };
  ceilingHeight: number;
  posts: Post[];
  elements: StructureElement[];
  materials: MaterialSelection;
}

export type ActivityLevel = 'calm' | 'moderate' | 'high' | 'extreme';
export type Preference = 'low' | 'medium' | 'high';

export interface CatProfile {
  name: string;
  breed: string;
  weightKg: number;
  targetWeightKg: number;
  ageMonths: number;
  catCount: number;
  activity: ActivityLevel;
  heightPref: Preference;
  hidingPref: Preference;
  hammockPref: Preference;
  spaceUse: 'climber' | 'lounger' | 'explorer' | 'hider';
}

export type Severity = 'error' | 'warning' | 'info';

export interface ValidationIssue {
  severity: Severity;
  code: string;
  message: string;
  elementId?: string;
}
