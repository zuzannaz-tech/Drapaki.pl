import * as THREE from 'three';

// ─────────────────────────────────────────────────────────────
//  Mutable runtime shared between the 3D loop and the UI.
//  (kept outside React state to avoid re-renders at 60 fps)
// ─────────────────────────────────────────────────────────────

export type AnimName = 'idle' | 'walk' | 'run' | 'jump' | 'sit' | 'sniff' | 'spin' | 'stretch' | 'peek';

export interface CatRuntime {
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  anim: AnimName;
  animT: number;
  /** 0..1 progress of current jump (for pose) */
  jumpT: number;
  perchId: string | null;
  grounded: boolean;
}

export const catRt: CatRuntime = {
  pos: new THREE.Vector3(0, 0, 2.2),
  yaw: Math.PI,
  speed: 0,
  anim: 'idle',
  animT: 0,
  jumpT: 0,
  perchId: null,
  grounded: true,
};

export const camCtl = {
  yaw: 0.35,
  pitch: 0.82,
  dist: 9,
  targetDist: 4.2,
  /** UI button impulses */
  yawImpulse: 0,
  zoomImpulse: 0,
};

export const keys = new Set<string>();

if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as Record<string, unknown>).__cat = catRt;

/** Commands invoked from UI buttons; implemented by CatController. */
export const catCommands = {
  jump: () => {},
  down: () => {},
  inspect: () => {},
  tour: () => {},
  stop: () => {},
};

/** nearest POI id for the HUD prompt */
export const nearPoi = { id: null as string | null, label: '' };

export function resetRuntime() {
  catRt.pos.set(0, 0, 2.2);
  catRt.yaw = Math.PI;
  catRt.speed = 0;
  catRt.anim = 'idle';
  catRt.perchId = null;
  catRt.grounded = true;
  camCtl.dist = 9;
  camCtl.targetDist = 4.2;
  camCtl.pitch = 0.82;
  camCtl.yaw = 0.35;
}
