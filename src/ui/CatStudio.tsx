import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CHARACTERS } from '../data/characters';
import type { CharacterId } from '../data/types';
import { CatAvatar, GltfCat } from '../three/characters/CatAvatar';
import { validateRig, type RigReport } from '../three/characters/rig';
import type { AnimName, CatRuntime } from '../three/world/runtime';

// ─────────────────────────────────────────────────────────────
//  Studio postaci (#studio): akceptacja wyglądu Hani i Skazy,
//  pozy, ujęcia, dodatki, pomiar FPS, test pipeline GLB.
// ─────────────────────────────────────────────────────────────

const mk = (x: number): CatRuntime => ({ pos: new THREE.Vector3(x, 0, 0), yaw: 0, speed: 0, anim: 'idle', animT: 0, jumpT: 0, perchId: null, grounded: true });

const VIEWS: Record<string, { pos: [number, number, number]; target: [number, number, number] }> = {
  '3/4': { pos: [0.75, 0.42, 0.95], target: [0, 0.17, 0] },
  Przód: { pos: [0, 0.24, 1.05], target: [0, 0.2, 0] },
  Bok: { pos: [1.25, 0.22, 0], target: [0, 0.17, 0] },
  Tył: { pos: [-0.5, 0.4, -1.0], target: [0, 0.17, 0] },
  Pyszczki: { pos: [0, 0.3, 0.95], target: [0, 0.27, 0.2] },
  Hania: { pos: [-0.17, 0.275, 0.6], target: [-0.17, 0.255, 0.17] },
  Skaza: { pos: [0.17, 0.285, 0.62], target: [0.17, 0.262, 0.18] },
  Profil: { pos: [-1.15, 0.2, 0.05], target: [0, 0.16, 0] },
};
const POSES: [string, AnimName, number][] = [
  ['Stoi', 'idle', 0],
  ['Chód', 'walk', 0.45],
  ['Bieg', 'run', 1.4],
  ['Siad', 'sit', 0],
  ['Węszy', 'sniff', 0],
  ['Skok', 'jump', 0],
];

function Rig({ cats, pose, speed, shells, accessory, view, onFps, glb }: { cats: Record<CharacterId | 'glb', CatRuntime>; pose: AnimName; speed: number; shells: number | null; accessory: boolean; view: string; onFps: (f: number) => void; glb: THREE.Object3D | null }) {
  const { camera } = useThree();
  const ctl = useRef<{ target: THREE.Vector3; update: () => void } | null>(null);
  const fps = useRef({ n: 0, t: 0 });
  useEffect(() => {
    const v = VIEWS[view];
    camera.position.set(...v.pos);
    ctl.current?.target.set(...v.target);
    ctl.current?.update();
  }, [view, camera]);
  useFrame(({ clock }, dt) => {
    for (const rt of Object.values(cats)) {
      rt.anim = pose;
      rt.speed = speed;
      rt.animT += dt;
      if (pose === 'jump') {
        const j = (clock.elapsedTime % 1.3) / 1.3;
        rt.jumpT = j;
        rt.pos.y = j > 0.15 && j < 0.9 ? Math.sin(((j - 0.15) / 0.75) * Math.PI) * 0.12 : 0;
      } else rt.pos.y = 0;
    }
    fps.current.n++;
    fps.current.t += dt;
    if (fps.current.t > 1) {
      onFps(Math.round(fps.current.n / fps.current.t));
      fps.current = { n: 0, t: 0 };
    }
  });
  return (
    <>
      <OrbitControls ref={ctl as never} makeDefault minDistance={0.25} maxDistance={3} target={VIEWS['3/4'].target} />
      <CatAvatar def={CHARACTERS.hania} rt={cats.hania} shells={shells ?? undefined} accessory={accessory} />
      <CatAvatar def={CHARACTERS.skaza} rt={cats.skaza} shells={shells ?? undefined} accessory={accessory} />
      {glb && <GltfCat def={CHARACTERS.hania} rt={cats.glb} scene={glb} />}
    </>
  );
}

export function CatStudio() {
  const cats = useMemo(() => ({ hania: mk(-0.17), skaza: mk(0.17), glb: mk(0.62) }) as Record<CharacterId | 'glb', CatRuntime>, []);
  const [pose, setPose] = useState(0);
  const [view, setView] = useState('3/4');
  const [shells, setShells] = useState<number | null>(null);
  const [accessory, setAccessory] = useState(false);
  const [fps, setFps] = useState(0);
  const [report, setReport] = useState<string | null>(null);
  const [glb, setGlb] = useState<THREE.Object3D | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  const testGlb = async () => {
    setReport('Eksport → GLB → import → walidacja…');
    try {
      const src = sceneRef.current?.getObjectByName('Cat_hania');
      if (!src) throw new Error('brak modelu Hani w scenie');
      const copy = skClone(src);
      // export the bind (rest) pose, as an artist would deliver it
      (copy.getObjectByName('Body') as THREE.SkinnedMesh | undefined)?.skeleton.pose();
      copy.traverse((o) => o.userData.noExport && (o.visible = false));
      const bin = (await new GLTFExporter().parseAsync(copy, { binary: true, onlyVisible: true })) as ArrayBuffer;
      const gltf = await new GLTFLoader().parseAsync(bin, '');
      const r: RigReport = validateRig(gltf.scene, 'hania');
      gltf.scene.position.set(0, 0, 0);
      setGlb(gltf.scene);
      setReport(
        `GLB ${(bin.byteLength / 1024).toFixed(0)} KB — ${r.ok ? 'ZGODNY' : 'NIEZGODNY'}\n` +
          [...r.errors.map((e) => '✗ ' + e), ...r.warnings.map((w) => '! ' + w), ...r.info.map((i) => '· ' + i)].join('\n') +
          '\nGLB po prawej jest sterowany tym samym animatorem.',
      );
    } catch (e) {
      setReport('Błąd: ' + (e as Error).message);
    }
  };

  const [label, anim, speed] = POSES[pose];
  return (
    <div className="studio">
      <Canvas
        shadows="soft"
        dpr={[1, 2]}
        camera={{ fov: 32, near: 0.01, far: 20, position: VIEWS['3/4'].pos }}
        gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
        onCreated={({ scene }) => (sceneRef.current = scene)}
      >
        <color attach="background" args={['#0a0908']} />
        <ambientLight intensity={0.15} />
        <spotLight position={[1.2, 2.2, 1.6]} angle={0.5} penumbra={0.8} intensity={7} color="#ffe2b8" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0001} decay={1.5} />
        <spotLight position={[-1.5, 1.2, -1.4]} angle={0.7} penumbra={1} intensity={5} color="#9fb3d6" decay={1.5} />
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={2} color="#ffd9a0" position={[0, 3, 3]} scale={[4, 2, 1]} />
          <Lightformer form="rect" intensity={1} color="#c9a24a" position={[-3, 1, 0]} rotation-y={Math.PI / 2} scale={[3, 1, 1]} />
          <Lightformer form="ring" intensity={1.2} color="#ffffff" position={[2, 2, -2]} scale={1} />
        </Environment>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[3, 64]} />
          <meshStandardMaterial color="#14110e" roughness={0.7} />
        </mesh>
        <ContactShadows position={[0, 0.001, 0]} opacity={0.6} scale={2} blur={2} far={0.6} />
        <Rig cats={cats} pose={anim} speed={speed} shells={shells} accessory={accessory} view={view} onFps={setFps} glb={glb} />
      </Canvas>
      <div className="studio__ui">
        <a className="brand" href="#" onClick={() => (location.hash = '')}>
          <span className="brand__mark">DRAPAKI</span>
          <span className="brand__sub">Studio postaci · akceptacja wyglądu</span>
        </a>
        <div className="studio__panel">
          <div className="section__t">Ujęcie</div>
          <div className="seg">
            {Object.keys(VIEWS).map((v) => (
              <button key={v} className={view === v ? 'is-on' : ''} onClick={() => setView(v)}>
                {v}
              </button>
            ))}
          </div>
          <div className="section__t" style={{ marginTop: 12 }}>
            Poza: {label}
          </div>
          <div className="seg">
            {POSES.map(([l], i) => (
              <button key={l} className={pose === i ? 'is-on' : ''} onClick={() => setPose(i)}>
                {l}
              </button>
            ))}
          </div>
          <div className="section__t" style={{ marginTop: 12 }}>
            Futro — warstwy (Auto = jak w aplikacji) · {fps} FPS
          </div>
          <div className="seg">
            {[null, 0, 4, 8, 12].map((s) => (
              <button key={String(s)} className={shells === s ? 'is-on' : ''} onClick={() => setShells(s)}>
                {s === null ? 'Auto' : s}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button className={`btn btn--sm ${accessory ? 'btn--gold' : ''}`} onClick={() => setAccessory((a) => !a)}>
              Dodatki: {accessory ? 'wł.' : 'wył.'}
            </button>
            <button className="btn btn--sm" onClick={testGlb}>
              Test pipeline GLB
            </button>
          </div>
          {report && <pre className="studio__report">{report}</pre>}
        </div>
      </div>
    </div>
  );
}
