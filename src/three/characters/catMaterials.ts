import * as THREE from 'three';
import type { CharacterId } from '../../data/types';
import { bodyTexture, furNormalTexture, headTexture, irisTexture, strandTexture } from './coat';
import type { CatMaterials } from './rig';

// ─────────────────────────────────────────────────────────────
//  Materiały kotów + futro warstwowe („shell fur”).
//  Warstwa = ta sama siatka (współdzielona geometria i szkielet)
//  wypchnięta wzdłuż normalnej o furLen·poziom; pasma wycinane
//  teksturą losowych wysokości. Jeden program GPU dla wszystkich
//  warstw (różnią się tylko uniformami).
// ─────────────────────────────────────────────────────────────

const LOOK: Record<CharacterId, { rough: number; sheen: string; normal: number; iris: [string, string]; nose: string; earOuter: string; earInner: string; hair: string; rootAO: number }> = {
  // Hania: krótka, lśniąca czerń
  hania: { rough: 0.48, sheen: '#3c3d44', normal: 0.35, iris: ['#9fae34', '#d8c548'], nose: '#1b1311', earOuter: '#120d0b', earInner: '#5c4340', hair: '#8f8a84', rootAO: 1 },
  // Skaza: gęste, długie futro, matowe
  skaza: { rough: 0.82, sheen: '#9a8f82', normal: 0.6, iris: ['#a39a3c', '#cfa648'], nose: '#b9776b', earOuter: '#7a6c5f', earInner: '#d6b0a6', hair: '#f4eee4', rootAO: 0.45 },
};

function patchFur(mat: THREE.MeshPhysicalMaterial, level: number, rootAO: number) {
  const strand = strandTexture();
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uShell = { value: level };
    sh.uniforms.uStrand = { value: strand };
    sh.uniforms.uAO = { value: rootAO };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float furLen;\nuniform float uShell;')
      .replace(
        '#include <skinning_vertex>',
        '#include <skinning_vertex>\ntransformed += normalize(objectNormal) * furLen * uShell;\ntransformed.y -= furLen * uShell * uShell * 0.35;',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uShell;\nuniform float uAO;\nuniform sampler2D uStrand;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float st = texture2D(uStrand, vNormalMapUv).r;
        if (uShell > 0.0 && st < 0.25 + uShell * 0.72) discard;
        diffuseColor.rgb *= mix(uAO, 1.08, uShell);`,
      );
  };
  mat.customProgramCacheKey = () => 'cat-fur';
}

function furBase(map: THREE.Texture, id: CharacterId) {
  const L = LOOK[id];
  const normal = furNormalTexture();
  return new THREE.MeshPhysicalMaterial({
    map,
    normalMap: normal,
    normalScale: new THREE.Vector2(L.normal, L.normal),
    roughness: L.rough,
    sheen: 1,
    sheenColor: new THREE.Color(L.sheen),
    sheenRoughness: 0.45,
  });
}

export interface CatMaterialSet extends CatMaterials {
  /** shell materials for body / head (index 0 = level 1) */
  bodyShells: THREE.MeshPhysicalMaterial[];
  headShells: THREE.MeshPhysicalMaterial[];
}

export function makeCatMaterials(id: CharacterId, shells: number, hq: boolean): CatMaterialSet {
  const L = LOOK[id];
  const ao = shells > 0 ? L.rootAO : 1;
  const fur = furBase(bodyTexture(id, hq ? 512 : 256), id);
  const head = furBase(headTexture(id, hq ? 512 : 256), id);
  patchFur(fur, 0, ao);
  patchFur(head, 0, ao);
  const shell = (base: THREE.MeshPhysicalMaterial, i: number) => {
    const m = base.clone();
    m.sheen = 0.6;
    patchFur(m, (i + 1) / shells, ao);
    return m;
  };
  const eye = new THREE.MeshPhysicalMaterial({
    map: irisTexture(L.iris[0], L.iris[1]),
    emissiveMap: irisTexture(L.iris[0], L.iris[1]),
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.12,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
  });
  return {
    fur,
    head,
    eye,
    dark: new THREE.MeshStandardMaterial({ color: '#080605', roughness: 0.4 }),
    nose: new THREE.MeshPhysicalMaterial({ color: L.nose, roughness: 0.45, clearcoat: 0.4 }),
    earOuter: new THREE.MeshStandardMaterial({ color: L.earOuter, roughness: 0.8 }),
    earInner: new THREE.MeshStandardMaterial({ color: L.earInner, roughness: 0.7, side: THREE.DoubleSide }),
    hair: new THREE.MeshStandardMaterial({ color: L.hair, roughness: 0.9 }),
    tuft: new THREE.MeshStandardMaterial({ color: '#16110d', roughness: 0.9 }),
    whisker: new THREE.LineBasicMaterial({ color: '#f2efe8', transparent: true, opacity: 0.45 }),
    bodyShells: Array.from({ length: shells }, (_, i) => shell(fur, i)),
    headShells: Array.from({ length: shells }, (_, i) => shell(head, i)),
  };
}
