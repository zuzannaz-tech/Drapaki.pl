import * as THREE from 'three';
import { Suspense, useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import '../../lib/previewModelLoader';
import { useThree } from '@react-three/fiber';
import { ITEM, WORK_SCALE, collectionUrl, layout, type Assembly, type CollectionId } from '../../data/collection';
import type { Obstacle, Perch } from '../world/navigation';
import type { ModuleFinish } from '../../data/collectionMaterials';
import { applyFinish, makeFinishMaterial } from './finishMaterial';

// ─────────────────────────────────────────────────────────────
//  Modele kolekcji w scenach 3D. Klony dzielą geometrię i materiały
//  (np. 3 słupki = 1 zestaw danych na GPU).
// ─────────────────────────────────────────────────────────────

// deferred release: survives StrictMode's mount → unmount → mount and quick re-selection
const pendingRelease = new Map<string, ReturnType<typeof setTimeout>>();

export function CollectionModel({ id, hq, dispose = false, ground = false, finish }: { id: CollectionId; hq: boolean; dispose?: boolean; ground?: boolean; finish?: ModuleFinish }) {
  const url = collectionUrl(id, hq);
  const { scene } = useGLTF(url, false, false); // no Draco/meshopt in our files — skips the WASM decoder (blocked by strict CSP)
  const obj = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        // own material instance per placed module (textures + shader program shared)
        m.material = makeFinishMaterial(m.material as THREE.MeshStandardMaterial, id);
        (m.material as THREE.MeshStandardMaterial).envMapIntensity = 0.8;
      }
    });
    return c;
  }, [scene, id]);
  useEffect(() => {
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) applyFinish(m.material as THREE.Material, finish);
    });
  }, [obj, finish]);
  // material instances are released with the module (shared textures stay cached)
  useEffect(
    () => () =>
      obj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (m.material as THREE.Material).dispose();
      }),
    [obj],
  );
  // optional: stand on y=0, centred in x/z (product view)
  const offset = useMemo(() => {
    if (!ground) return [0, 0, 0] as [number, number, number];
    // measured in the model's own space (independent of the scale applied on the primitive)
    obj.updateMatrixWorld(true);
    const inv = obj.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    obj.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g) return;
      if (!g.boundingBox) g.computeBoundingBox();
      box.union(g.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    });
    const c = box.getCenter(new THREE.Vector3());
    return [-c.x * WORK_SCALE, -box.min.y * WORK_SCALE, -c.z * WORK_SCALE] as [number, number, number];
  }, [obj, ground]);
  // heavy HQ models (product view) are released when no longer shown
  useEffect(() => {
    clearTimeout(pendingRelease.get(url));
    pendingRelease.delete(url);
    return () => {
      if (!dispose) return;
      pendingRelease.set(
        url,
        setTimeout(() => {
          pendingRelease.delete(url);
          scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            m.geometry.dispose();
            const mat = m.material as THREE.MeshStandardMaterial;
            [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap].forEach((t) => t?.dispose());
            mat.dispose();
          });
          useGLTF.clear(url);
        }, 1500),
      );
    };
  }, [scene, url, dispose]);
  return <primitive object={obj} scale={WORK_SCALE} position={offset} />;
}

export function CollectionAssembly({ assembly, hq = false, selected, onSelect }: { assembly: Assembly; hq?: boolean; selected?: string | null; onSelect?: (uid: string) => void }) {
  const placements = useMemo(() => layout(assembly), [assembly]);
  const finishes = useMemo(() => Object.fromEntries([...assembly.axis, ...assembly.side].map((n) => [n.uid, n.finish])), [assembly]);
  return (
    <group>
      {import.meta.env.DEV && <DevProbe />}
      {placements.map((p) => (
        <group
          key={p.uid}
          userData={{ baUid: p.uid, baId: p.id }}
          position={p.position}
          rotation={[0, p.rotationY, 0]}
          onClick={
            onSelect
              ? (e) => {
                  if (e.delta > 6) return;
                  e.stopPropagation();
                  onSelect(p.uid);
                }
              : undefined
          }
        >
          <Suspense fallback={null}>
            <CollectionModel id={p.id} hq={hq} finish={finishes[p.uid]} />
          </Suspense>
          {selected === p.uid && <SelectionRing id={p.id} />}
        </group>
      ))}
    </group>
  );
}

/** tylko DEV: udostępnia scenę testom automatycznym (renderowanie pojedynczego modułu i odczyt pikseli) */
function DevProbe() {
  const { scene, camera, gl } = useThree();
  useEffect(() => {
    const w = window as unknown as { __baScenes?: Set<object> };
    const entry = { scene, camera, gl };
    (w.__baScenes ??= new Set()).add(entry);
    return () => void w.__baScenes?.delete(entry);
  }, [scene, camera, gl]);
  return null;
}

function SelectionRing({ id }: { id: CollectionId }) {
  const r = id === 'MODULAR_POST' ? 0.13 : 0.32;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} renderOrder={5}>
      <ringGeometry args={[r, r + 0.008, 64]} />
      <meshBasicMaterial color="#e3c27a" transparent opacity={0.9} depthTest={false} />
    </mesh>
  );
}

// ── navigation for the cats (working approximations from measured bounds) ──
const KIND: Partial<Record<CollectionId, string>> = {
  NEST_SLING: 'hammock',
  NEST_BASKET: 'bed',
  CLOUD_REST: 'bed',
  HIDEOUT: 'house',
  UNIVERSAL_CONNECTOR: 'platform',
};
const LABEL = (id: CollectionId) => ITEM[id].label;

export function assemblyNavigation(a: Assembly): {
  perches: Perch[];
  obstacles: Obstacle[];
} {
  const S = WORK_SCALE;
  const perches: Perch[] = [];
  const obstacles: Obstacle[] = [];
  for (const p of layout(a)) {
    const it = ITEM[p.id];
    const [x, y, z] = p.position;
    if (p.id === 'BASE') {
      obstacles.push({ x, z, r: 0.95 * S + 0.04 });
      perches.push({
        id: `main:${p.uid}`,
        x: x + 0.2,
        y: y + it.axis!.top * S,
        z: z + 0.12,
        r: 0.08,
        label: LABEL(p.id),
        kind: 'platform',
        elementId: p.uid,
      });
      continue;
    }
    if (p.id === 'MODULAR_POST') continue;
    const kind = KIND[p.id];
    if (!kind) continue;
    // side modules: rest surface roughly at the module centre, slightly below its rim
    const top = it.role === 'axis' ? y + it.axis!.top * S : y + 0.05 * S;
    perches.push({
      id: `main:${p.uid}`,
      x,
      y: top,
      z,
      r: 0.07,
      label: LABEL(p.id),
      kind,
      elementId: p.uid,
    });
  }
  return { perches, obstacles };
}
