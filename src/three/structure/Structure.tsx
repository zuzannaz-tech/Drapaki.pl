import * as THREE from 'three';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import type { StructureConfig } from '../../data/types';
import { hasWall, wallZ } from '../../lib/geometry';
import { useStructureMaterials } from '../materials/MaterialLibrary';
import { Base, ElementMesh, PostMesh, S } from './parts';

interface Props {
  config: StructureConfig;
  hq?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** pokazuj ścianę / obrys sufitu */
  context?: boolean;
  position?: [number, number, number];
}

function SelectionBox({ get }: { get: () => THREE.Object3D | null | undefined }) {
  const box = useMemo(() => new THREE.Box3(), []);
  const inv = useMemo(() => new THREE.Matrix4(), []);
  const ref = useRef<THREE.Box3Helper>(null);
  // recompute in the render loop (no React state → no update loops)
  useFrame(({ clock }) => {
    const h = ref.current;
    if (!h) return;
    const target = get();
    if (!target || !target.parent) {
      h.visible = false;
      return;
    }
    box.setFromObject(target).expandByScalar(0.02);
    box.applyMatrix4(inv.copy(target.parent.matrixWorld).invert());
    h.visible = !box.isEmpty();
    (h.material as THREE.LineBasicMaterial).opacity = 0.55 + Math.sin(clock.elapsedTime * 4) * 0.35;
  });
  return <box3Helper ref={ref} args={[box, new THREE.Color('#e3c27a')]} material-transparent material-depthTest={false} renderOrder={10} />;
}

export const Structure = memo(function Structure({ config, hq = true, selectedId, onSelect, context = true, position }: Props) {
  const m = useStructureMaterials(config.materials, hq);
  const refs = useRef<Record<string, THREE.Group | null>>({});
  const [hover, setHover] = useState<string | null>(null);
  const interactive = !!onSelect;

  const click = (id: string) => (ev: ThreeEvent<MouseEvent>) => {
    if (!interactive || ev.delta > 6) return;
    ev.stopPropagation();
    onSelect!(id === selectedId ? null : id);
  };

  const wall = hasWall(config);
  const wz = wallZ(config) * S;
  const ceil = config.ceilingHeight * S;
  const showCeiling = config.mount === 'floor-ceiling' || config.mount === 'hybrid';
  const ceilingPts = useMemo(() => {
    const w = Math.max(1.4, config.base.w * S + 0.8) / 2;
    const d = Math.max(1.0, config.base.d * S + 0.8) / 2;
    return [
      [-w, ceil, -d],
      [w, ceil, -d],
      [w, ceil, d],
      [-w, ceil, d],
      [-w, ceil, -d],
    ] as [number, number, number][];
  }, [config.base.w, config.base.d, ceil]);

  useEffect(() => {
    if (!interactive) return;
    document.body.style.cursor = hover ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hover, interactive]);

  return (
    <group position={position}>
      <Base m={m} c={config} />
      {config.posts.map((p) => (
        <PostMesh key={p.id} p={p} m={m} c={config} />
      ))}
      {config.elements.map((e) => (
        <group
          key={e.id}
          ref={(g) => (refs.current[e.id] = g)}
          onClick={click(e.id)}
          onPointerOver={interactive ? (ev) => (ev.stopPropagation(), setHover(e.id)) : undefined}
          onPointerOut={interactive ? () => setHover((h) => (h === e.id ? null : h)) : undefined}
          userData={{ elementId: e.id }}
        >
          <ElementMesh e={e} m={m} c={config} />
        </group>
      ))}
      {selectedId && <SelectionBox get={() => refs.current[selectedId]} />}

      {context && wall && (
        <group>
          <mesh position={[0, 1.5, wz - 0.01]} receiveShadow>
            <planeGeometry args={[4.5, 3]} />
            <meshStandardMaterial color="#121214" roughness={0.92} />
          </mesh>
          {config.mount === 'wall-system' &&
            [-0.9, 0, 0.9].map((x) => (
              <mesh key={x} position={[x, 1.35, wz + 0.006]} material={m.metal}>
                <boxGeometry args={[0.02, 2.5, 0.012]} />
              </mesh>
            ))}
        </group>
      )}
      {context && showCeiling && (
        <Line points={ceilingPts} color="#c9a24a" transparent opacity={0.35} lineWidth={1} dashed dashSize={0.06} gapSize={0.05} />
      )}
    </group>
  );
});
