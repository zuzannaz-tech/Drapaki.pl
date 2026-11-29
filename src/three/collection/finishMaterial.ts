import * as THREE from 'three';
import type { CollectionId } from '../../data/collection';
import { FINISH, MODULE_SURFACES, type ModuleFinish, type Surface } from '../../data/collectionMaterials';

// ─────────────────────────────────────────────────────────────
//  Materiał modułu z obsługą wykończeń (patrz collectionMaterials.ts).
//  Każda instancja ma WŁASNĄ kopię materiału (zmiana jednego modułu
//  nie dotyka innych), tekstury i program GPU są współdzielone.
// ─────────────────────────────────────────────────────────────

const masks = new Map<CollectionId, THREE.Texture>();
function maskTexture(id: CollectionId) {
  let t = masks.get(id);
  if (!t) {
    t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}collection/masks/${id}.png`);
    t.flipY = false; // glTF UV convention
    t.colorSpace = THREE.NoColorSpace;
    masks.set(id, t);
  }
  return t;
}

type U = {
  uMask: { value: THREE.Texture };
  uOn: { value: THREE.Vector3 };
  uMean: { value: THREE.Vector3 };
  uTW: { value: THREE.Color };
  uTS: { value: THREE.Color };
  uTM: { value: THREE.Color };
  uRough: { value: THREE.Vector3 };
  uMetal: { value: THREE.Vector3 };
};

const FRAG_COMMON = /* glsl */ `
uniform sampler2D uMask; uniform vec3 uOn; uniform vec3 uMean;
uniform vec3 uTW; uniform vec3 uTS; uniform vec3 uTM; uniform vec3 uRough; uniform vec3 uMetal;`;
const FRAG_TINT = /* glsl */ `
vec3 baMask = texture2D(uMask, vMapUv).rgb * uOn;
float baL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
diffuseColor.rgb = mix(diffuseColor.rgb, uTW * clamp(baL / max(uMean.x, 1e-3), 0.0, 2.5), baMask.r);
diffuseColor.rgb = mix(diffuseColor.rgb, uTS * clamp(baL / max(uMean.y, 1e-3), 0.0, 2.5), baMask.g);
diffuseColor.rgb = mix(diffuseColor.rgb, uTM * clamp(baL / max(uMean.z, 1e-3), 0.0, 2.5), baMask.b);`;

export function makeFinishMaterial(base: THREE.MeshStandardMaterial, id: CollectionId): THREE.MeshStandardMaterial {
  const mat = base.clone();
  const s = MODULE_SURFACES[id];
  if (!s) return mat;
  const u: U = {
    uMask: { value: maskTexture(id) },
    uOn: { value: new THREE.Vector3() },
    uMean: { value: new THREE.Vector3(s.wood?.mean ?? 1, s.soft?.mean ?? 1, s.metal?.mean ?? 1) },
    uTW: { value: new THREE.Color() },
    uTS: { value: new THREE.Color() },
    uTM: { value: new THREE.Color() },
    uRough: { value: new THREE.Vector3(0.5, 0.9, 0.4) },
    uMetal: { value: new THREE.Vector3(0, 0, 1) },
  };
  mat.userData.finish = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_COMMON}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${FRAG_TINT}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, uRough.x, baMask.r);\nroughnessFactor = mix(roughnessFactor, uRough.y, baMask.g);\nroughnessFactor = mix(roughnessFactor, uRough.z, baMask.b);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, uMetal.x, baMask.r);\nmetalnessFactor = mix(metalnessFactor, uMetal.y, baMask.g);\nmetalnessFactor = mix(metalnessFactor, uMetal.z, baMask.b);');
  };
  mat.customProgramCacheKey = () => 'ba-finish';
  return mat;
}

/** applies a module finish to its material instance (uniform updates only — no recompilation) */
export function applyFinish(mat: THREE.Material, finish: ModuleFinish | undefined) {
  const u = mat.userData.finish as U | undefined;
  if (!u) return;
  const set = (s: Surface, axis: 'x' | 'y' | 'z', tint: THREE.Color) => {
    const f = finish?.[s] ? FINISH[finish[s]!] : undefined;
    u.uOn.value[axis] = f ? 1 : 0;
    if (!f) return;
    tint.set(f.color);
    u.uRough.value[axis] = f.roughness;
    u.uMetal.value[axis] = f.metalness;
  };
  set('wood', 'x', u.uTW.value);
  set('soft', 'y', u.uTS.value);
  set('metal', 'z', u.uTM.value);
}
