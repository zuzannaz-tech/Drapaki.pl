import { Suspense, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { SkeletonUtils } from 'three-stdlib';
import type { CharacterDef } from '../../data/characters';
import type { CatRuntime } from '../world/runtime';
import { ProceduralCat } from './ProceduralCat';

// ─────────────────────────────────────────────────────────────
//  Punkt wymiany modeli: jeśli def.model.gltfUrl jest ustawione,
//  ładowany jest (leniwie) autentyczny model GLB Hani/Skazy.
//  Oczekiwane klipy (opcjonalne): idle, walk, run, jump, sit, sniff.
//  W przeciwnym razie — proceduralny placeholder.
// ─────────────────────────────────────────────────────────────

function GltfCat({ def, rt, url }: { def: CharacterDef; rt: CatRuntime; url: string }) {
  const { scene, animations } = useGLTF(url);
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { actions, ref } = useAnimations(animations, clone);
  useEffect(() => {
    actions.idle?.play();
  }, [actions]);
  useFrame(() => {
    clone.position.copy(rt.pos);
    clone.rotation.y = rt.yaw;
    const want = rt.anim === 'peek' ? 'sniff' : rt.anim === 'spin' || rt.anim === 'stretch' ? 'idle' : rt.anim;
    Object.entries(actions).forEach(([name, a]) => {
      if (!a) return;
      if (name === want && !a.isRunning()) a.reset().fadeIn(0.2).play();
      if (name !== want && a.isRunning()) a.fadeOut(0.2);
    });
  });
  return <primitive ref={ref} object={clone} scale={def.scale} />;
}

export function CatAvatar({ def, rt, emissive }: { def: CharacterDef; rt: CatRuntime; emissive?: number }) {
  if (def.model.gltfUrl) {
    return (
      <Suspense fallback={<ProceduralCat def={def} rt={rt} emissive={emissive} />}>
        <GltfCat def={def} rt={rt} url={def.model.gltfUrl} />
      </Suspense>
    );
  }
  return <ProceduralCat def={def} rt={rt} emissive={emissive} />;
}
