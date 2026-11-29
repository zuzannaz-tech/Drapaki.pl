import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, Sparkles } from '@react-three/drei';
import gsap from 'gsap';
import { CHARACTERS } from '../../data/characters';
import { REFERENCE_MODEL } from '../../data/referenceModel';
import type { CharacterId } from '../../data/types';
import { useStore } from '../../state/store';
import { CatAvatar } from '../characters/CatAvatar';
import { Structure } from '../structure/Structure';
import type { CatRuntime } from '../world/runtime';
import { NeuralNetwork } from './NeuralNetwork';

// ─────────────────────────────────────────────────────────────
//  Filmowe intro: sieć neuronowa rośnie w ciemności, kamera
//  prześlizguje się po makrodetalach (metal, sznur, tkanina, drewno),
//  światło przesuwa się po powierzchniach, potem odjazd i reveal
//  całej konstrukcji. Na końcu pojawiają się Hania i Skaza.
// ─────────────────────────────────────────────────────────────

export const introCtl = {
  skip: () => {},
  hoverCat: null as CharacterId | null,
};

type K = [number, number, number, number, number, number];
const KEYS: { k: K; d: number }[] = [
  { k: [0.13, 0.99, 0.2, 0, 0.93, -0.02], d: 0 },
  { k: [-0.1, 1.02, 0.36, -0.26, 0.86, 0], d: 2.6 },
  { k: [-0.12, 0.32, 0.66, -0.22, 0.2, 0.24], d: 2.4 },
  { k: [0.8, 1.38, 0.75, 0.44, 1.14, 0.26], d: 2.4 },
  { k: [0.5, 2.35, 0.8, 0, 2.12, 0.05], d: 2.2 },
  { k: [2.7, 1.75, 3.7, 0, 1.0, 0], d: 3.4 },
];

const mkRt = (x: number, y: number, z: number, yaw: number, anim: CatRuntime['anim']): CatRuntime => ({
  pos: new THREE.Vector3(x, y, z),
  yaw,
  speed: 0,
  anim,
  animT: 0,
  jumpT: 0,
  perchId: null,
  grounded: true,
});

export function IntroScene({ onReveal }: { onReveal: () => void }) {
  const { camera, pointer } = useThree();
  const quality = useStore((s) => s.quality);
  const hq = quality === 'high';
  const cam = useRef({ px: KEYS[0].k[0], py: KEYS[0].k[1], pz: KEYS[0].k[2], tx: KEYS[0].k[3], ty: KEYS[0].k[4], tz: KEYS[0].k[5] });
  const net = useMemo(() => ({ value: 0 }), []);
  const fx = useRef({ sweep: -1.5, cats: 0, structure: 0, orbit: 0, done: false });
  const catsGroup = useRef<THREE.Group>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const spotTarget = useMemo(() => new THREE.Object3D(), []);
  const lookAt = useMemo(() => new THREE.Vector3(), []);

  const haniaRt = useMemo(() => mkRt(-0.22, 0.42, 0.04, 0.6, 'sit'), []);
  const skazaRt = useMemo(() => mkRt(0.42, 0.0, 0.62, 0.64, 'idle'), []);

  useEffect(() => {
    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      onComplete: () => {
        fx.current.done = true;
        onReveal();
      },
    });
    tl.to(net, { value: 1, duration: 5.5, ease: 'power1.inOut' }, 0);
    tl.to(fx.current, { structure: 1, duration: 2.5, ease: 'power2.out' }, 0.4);
    let t = 0.3;
    for (let i = 1; i < KEYS.length; i++) {
      const [px, py, pz, tx, ty, tz] = KEYS[i].k;
      tl.to(cam.current, { px, py, pz, tx, ty, tz, duration: KEYS[i].d, ease: i === KEYS.length - 1 ? 'power3.inOut' : 'sine.inOut' }, t);
      t += KEYS[i].d * 0.92;
    }
    tl.to(fx.current, { sweep: 1.5, duration: t, ease: 'none' }, 0);
    tl.to(fx.current, { cats: 1, duration: 1.4, ease: 'back.out(1.6)' }, t - 1.6);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || useStore.getState().stage !== 'intro') tl.progress(1);
    introCtl.skip = () => {
      if (tl.progress() < 1) tl.progress(1);
    };
    return () => {
      tl.kill();
      introCtl.skip = () => {};
    };
  }, [net, onReveal]);

  useFrame(({ clock }, dt) => {
    const c = cam.current;
    const f = fx.current;
    let px = c.px;
    let py = c.py;
    let pz = c.pz;
    let tx = c.tx;
    let ty = c.ty;
    let tz = c.tz;
    if (f.done) {
      // slow orbit + hover focus on a cat
      f.orbit += dt * 0.06;
      const base = Math.atan2(2.7, 3.7);
      const a = base + Math.sin(f.orbit) * 0.35;
      const r = Math.hypot(2.7, 3.7);
      px = Math.sin(a) * r;
      pz = Math.cos(a) * r;
      const h = introCtl.hoverCat;
      if (h) {
        const rt = h === 'hania' ? haniaRt : skazaRt;
        tx = rt.pos.x;
        ty = rt.pos.y + 0.25;
        tz = rt.pos.z;
        px = rt.pos.x + Math.sin(a) * 1.4;
        py = rt.pos.y + 0.75;
        pz = rt.pos.z + Math.cos(a) * 1.4;
      }
      const k = 1 - Math.exp(-dt * 2);
      camera.position.lerp(new THREE.Vector3(px + pointer.x * 0.25, py + pointer.y * 0.12, pz), k);
      lookAt.lerp(new THREE.Vector3(tx, ty, tz), k);
    } else {
      camera.position.set(px + pointer.x * 0.04, py + pointer.y * 0.03, pz);
      lookAt.set(tx, ty, tz);
    }
    camera.lookAt(lookAt);
    if (spot.current) {
      spotTarget.position.set(f.sweep, 1.1 + Math.sin(clock.elapsedTime * 0.4) * 0.6, 0);
      spot.current.target = spotTarget;
    }
    if (catsGroup.current) {
      catsGroup.current.scale.setScalar(Math.max(0.0001, f.cats));
      catsGroup.current.visible = f.cats > 0.01;
    }
  });

  return (
    <>
      <color attach="background" args={['#030303']} />
      <fog attach="fog" args={['#030303', 4, 16]} />
      <ambientLight intensity={0.06} />
      <spotLight ref={spot} position={[1.8, 4.5, 2.2]} angle={0.42} penumbra={0.9} intensity={45} color="#ffd8a0" castShadow={hq} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} decay={1.6} />
      <primitive object={spotTarget} />
      <spotLight position={[-2.5, 3, -2.5]} angle={0.6} penumbra={1} intensity={30} color="#7d93b8" decay={1.6} />
      <pointLight position={[0, 0.5, 1.2]} intensity={1.5} color="#c9a24a" distance={3} />
      <Environment resolution={hq ? 256 : 64} frames={1}>
        <Lightformer form="rect" intensity={2.5} color="#ffd9a0" position={[0, 5, -5]} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#c9a24a" position={[-5, 1.5, 1]} rotation-y={Math.PI / 2} scale={[6, 0.6, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[4, 3, 4]} scale={1.5} />
      </Environment>

      <NeuralNetwork radius={8} count={hq ? 10 : 6} driver={net} opacity={0.9} seed={4242} />
      <NeuralNetwork radius={10} count={hq ? 8 : 4} driver={net} opacity={0.5} flat y={0.001} seed={99} />
      <Sparkles count={hq ? 220 : 70} scale={[8, 4, 8]} position={[0, 1.6, 0]} size={2.4} speed={0.18} color="#e2bd72" opacity={0.7} />

      <Structure config={REFERENCE_MODEL} hq={hq} />

      <group ref={catsGroup}>
        <CatAvatar def={CHARACTERS.hania} rt={haniaRt} />
        <CatAvatar def={CHARACTERS.skaza} rt={skazaRt} />
      </group>

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[12, 64]} />
        <meshStandardMaterial color="#050505" roughness={0.42} metalness={0.6} />
      </mesh>
      <ContactShadows position={[0, 0.002, 0]} opacity={0.7} scale={6} blur={2.2} far={2.5} resolution={hq ? 1024 : 256} />
    </>
  );
}
