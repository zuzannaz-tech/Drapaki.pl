import * as THREE from 'three';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, useGLTF } from '@react-three/drei';
import '../../lib/previewModelLoader';
import { CAT_ASSETS, catModelUrl } from '../../data/catAssets';
import { PEDESTAL_ANCHORS } from '../../data/introManifest';
import type { CharacterId } from '../../data/types';

// ─────────────────────────────────────────────────────────────
//  Przezroczysta warstwa WebGL nad ostatnią klatką filmu.
//  Kamera jest skalibrowana do kadru: z pomiaru blatów podestów
//  w klatce (środek, szerokość, spłaszczenie elipsy) wyznaczamy
//  odległość, wysokość i pochylenie kamery, a następnie środki
//  blatów w 3D. Koty stoją dokładnie na tych punktach.
// ─────────────────────────────────────────────────────────────

const VFOV = 30; // deg — założony obiektyw nagrania
const ASPECT = 16 / 9;
const PEDESTAL_D = 0.62; // m — średnica blatu podestu (skala świata)
const TOP_ELLIPSE = 0.097; // wysokość/szerokość elipsy blatu w klatce (pomiar)

function calibrate() {
  const tv = Math.tan(THREE.MathUtils.degToRad(VFOV / 2));
  const th = tv * ASPECT;
  const elev = Math.asin(TOP_ELLIPSE); // kąt patrzenia w dół na blat
  const pts = (['left', 'right'] as const).map((k) => {
    const a = PEDESTAL_ANCHORS[k];
    const dist = PEDESTAL_D / (a.width * 2 * th);
    const nx = a.x * 2 - 1;
    const ny = 1 - a.y * 2;
    return { dir: new THREE.Vector3(nx * th, ny * tv, -1).normalize(), dist };
  });
  // pochylenie kamery tak, by promień do środka blatu opadał o `elev`
  const below = Math.atan(-((1 - PEDESTAL_ANCHORS.left.y * 2) * tv));
  const pitch = elev - below;
  const rot = new THREE.Matrix4().makeRotationX(-pitch);
  const world = pts.map((p) => p.dir.clone().multiplyScalar(p.dist).applyMatrix4(rot));
  const topY = (world[0].y + world[1].y) / 2;
  world.forEach((w) => (w.y = topY));
  return { pitch, left: world[0], right: world[1] };
}

export const CALIB = calibrate();

function CameraRig() {
  const { camera } = useThree();
  useLayoutEffect(() => {
    camera.position.set(0, 0, 0);
    camera.rotation.set(-CALIB.pitch, 0, 0);
    (camera as THREE.PerspectiveCamera).fov = VFOV;
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
}

interface CatProps {
  id: CharacterId;
  at: THREE.Vector3;
  hq: boolean;
  delay: number;
  selected: boolean;
  dimmed: boolean;
  onPick: (id: CharacterId) => void;
  onShown: () => void;
}

function PedestalCat({ id, at, hq, delay, selected, dimmed, onPick, onShown }: CatProps) {
  const asset = CAT_ASSETS[id];
  const { scene } = useGLTF(catModelUrl(id, hq), false, false); // no Draco/meshopt in our files
  const body = useRef<THREE.Group>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const rim = useRef<THREE.PointLight>(null);
  const t0 = useRef<number | null>(null);
  const shown = useRef(false);

  // normalise: feet on y=0, centred in x/z, real-world height
  const fit = useMemo(() => {
    // measure in the model's own space (independent of any scale/parent already applied)
    scene.updateMatrixWorld(true);
    const inv = scene.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    scene.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g) return;
      if (!g.boundingBox) g.computeBoundingBox();
      box.union(g.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    });
    const size = box.getSize(new THREE.Vector3());
    const s = asset.heightM / size.y;
    const c = box.getCenter(new THREE.Vector3());
    const mats: THREE.MeshStandardMaterial[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.envMapIntensity = 0.55;
        mats.push(mat);
      }
    });
    return { s, offset: new THREE.Vector3(-c.x * s, -box.min.y * s, -c.z * s), mats };
  }, [scene, asset.heightM]);

  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.copy(at);
    return o;
  }, [at]);

  useEffect(() => {
    if (spot.current) spot.current.target = target;
  }, [target]);

  useFrame(({ clock }) => {
    if (t0.current === null) t0.current = clock.elapsedTime;
    const t = clock.elapsedTime - t0.current - delay;
    const p = THREE.MathUtils.clamp(t / 1.8, 0, 1);
    const e = p * p * (3 - 2 * p);
    for (const m of fit.mats) {
      const fading = e < 1;
      if (m.transparent !== fading) {
        m.transparent = fading;
        m.needsUpdate = true;
      }
      m.opacity = e;
      m.depthWrite = e > 0.6;
    }
    if (p >= 1 && !shown.current) {
      shown.current = true;
      onShown();
    }
    // light reveal: the beam warms up slightly ahead of the cat
    const beam = THREE.MathUtils.clamp((t + 0.5) / 1.4, 0, 1);
    if (spot.current) spot.current.intensity = beam * (selected ? 7.5 : dimmed ? 4.6 : 6);
    if (rim.current) rim.current.intensity = THREE.MathUtils.lerp(rim.current.intensity, selected ? 0.9 : 0.25 * beam, 0.08);
    // the only motion a static sculpt allows: very soft breathing, anchored at the paws
    if (body.current) {
      const b = Math.sin(clock.elapsedTime * Math.PI * 2 * asset.breathHz);
      body.current.scale.set(1, 1 + b * 0.0035, 1 + b * 0.002);
    }
  });

  return (
    <group position={at}>
      <primitive object={target} />
      <spotLight ref={spot} position={[0.05, 1.5, -0.25]} angle={0.42} penumbra={1} decay={1.6} color="#ffc68c" intensity={0} castShadow={false} />
      <pointLight ref={rim} position={[-0.25, 0.45, -0.35]} distance={1.4} decay={2} color="#ffb877" intensity={0} />
      <group ref={body} rotation={[0, asset.yaw, 0]}>
        <primitive object={scene} scale={fit.s} position={fit.offset} />
      </group>
      {/* generous invisible hit volume — easy to tap on phones */}
      <mesh
        position={[0, asset.heightM * 0.55, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onPick(id);
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <cylinderGeometry args={[PEDESTAL_D * 0.42, PEDESTAL_D * 0.42, asset.heightM * 1.35, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      <ContactShadows position={[0, 0.002, 0]} scale={PEDESTAL_D * 0.95} opacity={0.55} blur={2.6} far={0.3} resolution={hq ? 512 : 256} color="#1c120b" frames={1} />
    </group>
  );
}

function CalibRings() {
  return (
    <>
      {[CALIB.left, CALIB.right].map((p, i) => (
        <mesh key={i} position={p} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[PEDESTAL_D / 2 - 0.006, PEDESTAL_D / 2, 96]} />
          <meshBasicMaterial color="#00ff88" />
        </mesh>
      ))}
    </>
  );
}

export default function PedestalScene({
  hq,
  guide,
  onPick,
  onShown,
  calib = false,
}: {
  hq: boolean;
  guide: CharacterId | null;
  onPick: (id: CharacterId) => void;
  onShown: (id: CharacterId) => void;
  calib?: boolean;
}) {
  return (
    <Canvas
      className="pedestal-canvas"
      dpr={hq ? [1, 2] : [1, 1.5]}
      gl={{ alpha: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0, powerPreference: 'high-performance' }}
      camera={{ fov: VFOV, near: 0.05, far: 30 }}
      onPointerMissed={() => (document.body.style.cursor = '')}
    >
      <CameraRig />
      <ambientLight intensity={0.05} />
      <hemisphereLight args={['#4a3a2a', '#000000', 0.35]} />
      {/* soft frontal fill so faces read, matching the film's dim spill */}
      <directionalLight position={[0, 0.6, 1]} intensity={0.5} color="#f3e2cc" />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1.2} color="#ffcf96" position={[0, 3, -2]} scale={[6, 1, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#9fb0c8" position={[0, 1, 3]} scale={[4, 1, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <PedestalCat id="hania" at={CALIB.left} hq={hq} delay={0.6} selected={guide === 'hania'} dimmed={guide === 'skaza'} onPick={onPick} onShown={() => onShown('hania')} />
        <PedestalCat id="skaza" at={CALIB.right} hq={hq} delay={1.4} selected={guide === 'skaza'} dimmed={guide === 'hania'} onPick={onPick} onShown={() => onShown('skaza')} />
      </Suspense>
      {calib && <CalibRings />}
    </Canvas>
  );
}
