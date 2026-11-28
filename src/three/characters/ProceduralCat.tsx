import * as THREE from 'three';
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import type { CharacterDef } from '../../data/characters';
import type { CatRuntime } from '../world/runtime';
import { makeAccessory } from './accessories';
import { createAnimator } from './animator';
import { makeCatMaterials } from './catMaterials';
import { buildCatModel } from './rig';

// ─────────────────────────────────────────────────────────────
//  Proceduralny model Hani / Skazy na szkielecie RIG_SPEC.
//  Model jest tymczasowym odpowiednikiem docelowego GLB — ten sam
//  szkielet, ten sam animator.
// ─────────────────────────────────────────────────────────────

export function ProceduralCat({ def, rt, shells, hq = true, accessory = false }: { def: CharacterDef; rt: CatRuntime; shells: number; hq?: boolean; accessory?: boolean }) {
  const { model, animate } = useMemo(() => {
    const mats = makeCatMaterials(def.id, shells, hq);
    const model = buildCatModel(def.id, mats, hq ? 'high' : 'low');
    // shell fur layers: shared geometry + skeleton
    mats.bodyShells.forEach((m, i) => {
      const s = new THREE.SkinnedMesh(model.bodyGeo, m);
      s.bind(model.skeleton, model.body.bindMatrix);
      s.frustumCulled = false;
      s.name = `FurShell_${i}`;
      s.userData.noExport = true;
      model.root.add(s);
    });
    mats.headShells.forEach((m, i) => {
      const s = new THREE.Mesh(model.headGeo, m);
      s.name = `HeadFurShell_${i}`;
      s.userData.noExport = true;
      model.head.add(s);
    });
    return { model, animate: createAnimator(model.bones, def) };
  }, [def, shells, hq]);

  useEffect(() => {
    if (!accessory) return;
    const a = makeAccessory(def.id, model.bones);
    return () => {
      a?.removeFromParent();
    };
  }, [accessory, model, def.id]);

  useEffect(
    () => () => {
      model.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    },
    [model],
  );

  useFrame((s, dt) => animate(rt, Math.min(dt, 0.08), s.clock.elapsedTime));
  return <primitive object={model.root} />;
}
