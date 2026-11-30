import * as THREE from 'three';
import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import '../../lib/previewModelLoader';
import { SkeletonUtils } from 'three-stdlib';
import { RIG_SPEC } from '../../data/anatomy';
import type { CharacterDef } from '../../data/characters';
import { useStore } from '../../state/store';
import type { CatRuntime } from '../world/runtime';
import { createAnimator } from './animator';
import { ProceduralCat } from './ProceduralCat';
import { validateRig } from './rig';

// ─────────────────────────────────────────────────────────────
//  Punkt wymiany modeli. Jeśli def.model.gltfUrl jest ustawione,
//  ładowany jest GLB; przed użyciem przechodzi validateRig()
//  (nazwy + hierarchia + osie + proporcje). Zgodny GLB jest
//  sterowany TYM SAMYM animatorem co model proceduralny.
//  Niezgodny → ostrzeżenie w konsoli i powrót do modelu proceduralnego.
// ─────────────────────────────────────────────────────────────

interface Props {
  def: CharacterDef;
  rt: CatRuntime;
  /** wymuszona liczba warstw futra (studio); domyślnie wg jakości */
  shells?: number;
  accessory?: boolean;
}

export function GltfCat({ def, rt, scene }: { def: CharacterDef; rt: CatRuntime; scene: THREE.Object3D }) {
  const { clone, animate } = useMemo(() => {
    const clone = SkeletonUtils.clone(scene);
    const bones: Record<string, THREE.Object3D> = {};
    for (const [n] of RIG_SPEC) {
      const b = clone.getObjectByName(n);
      if (b) bones[n] = b;
    }
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
    return { clone, animate: createAnimator(bones, def) };
  }, [scene, def]);
  useFrame((s, dt) => animate(rt, Math.min(dt, 0.08), s.clock.elapsedTime));
  return <primitive object={clone} />;
}

function GltfOrFallback({ def, rt, url, shells, hq, accessory }: { def: CharacterDef; rt: CatRuntime; url: string; shells: number; hq: boolean; accessory?: boolean }) {
  const { scene } = useGLTF(url, false, false); // no Draco/meshopt in our files — skips the WASM decoder (blocked by strict CSP)
  const report = useMemo(() => validateRig(scene, def.id), [scene, def.id]);
  if (!report.ok) {
    console.warn(`[CatAvatar] ${def.name}: GLB niezgodny ze specyfikacją`, report);
    return <ProceduralCat def={def} rt={rt} shells={shells} hq={hq} accessory={accessory} />;
  }
  if (report.warnings.length) console.warn(`[CatAvatar] ${def.name}:`, report.warnings);
  return <GltfCat def={def} rt={rt} scene={scene} />;
}

export function CatAvatar({ def, rt, shells, accessory }: Props) {
  const hq = useStore((s) => s.quality) === 'high';
  const layers = shells ?? (hq ? def.furShells.hq : def.furShells.lite);
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    g.current.position.copy(rt.pos);
    g.current.rotation.y = rt.yaw + (rt.anim === 'spin' ? rt.animT * 9 : 0);
  });
  const fallback = <ProceduralCat def={def} rt={rt} shells={layers} hq={hq} accessory={accessory} />;
  return (
    <group ref={g}>
      {def.model.gltfUrl ? (
        <Suspense fallback={fallback}>
          <GltfOrFallback def={def} rt={rt} url={def.model.gltfUrl} shells={layers} hq={hq} accessory={accessory} />
        </Suspense>
      ) : (
        fallback
      )}
    </group>
  );
}
