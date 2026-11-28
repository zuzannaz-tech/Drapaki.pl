import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { CharacterDef } from '../../data/characters';
import type { CatRuntime } from '../world/runtime';

// ─────────────────────────────────────────────────────────────
//  PROCEDURALNY ZASTĘPNIK KOTA (placeholder).
//  Stylizowana bryła z prymitywów + proceduralny szkielet animacji
//  (chód, bieg, skok, siad, węszenie, obrót). NIE jest wierną kopią
//  wyglądu Hani ani Skazy — do podmiany na model GLB (patrz CatAvatar).
// ─────────────────────────────────────────────────────────────

function coatTexture(def: CharacterDef) {
  const s = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = def.coat.base;
  ctx.fillRect(0, 0, s, s);
  let seed = def.id.length * 131;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blobs = def.coat.kind === 'tortoiseshell' ? 70 : 30;
  for (let i = 0; i < blobs; i++) {
    const c = def.coat.patches[i % def.coat.patches.length];
    const x = r() * s;
    const y = r() * s;
    const rad = 4 + r() * (def.coat.kind === 'tortoiseshell' ? 18 : 30);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = def.coat.kind === 'tortoiseshell' ? 0.55 + r() * 0.4 : 0.35;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rad * (1 + r()), rad, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // fur strokes
  ctx.globalAlpha = 1;
  for (let i = 0; i < 4000; i++) {
    ctx.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.12)';
    const x = r() * s;
    const y = r() * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 2, y + 3 + r() * 4);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function ProceduralCat({ def, rt, emissive = 0 }: { def: CharacterDef; rt: CatRuntime; emissive?: number }) {
  const mats = useMemo(() => {
    const coat = coatTexture(def);
    return {
      fur: new THREE.MeshPhysicalMaterial({
        map: coat,
        roughness: 0.78,
        sheen: 1,
        sheenRoughness: 0.4,
        sheenColor: new THREE.Color(def.coat.kind === 'tortoiseshell' ? '#6a3a1a' : '#8a8580'),
        emissive: new THREE.Color(def.accent),
        emissiveIntensity: emissive,
      }),
      eye: new THREE.MeshPhysicalMaterial({ color: def.coat.eye, emissive: def.coat.eye, emissiveIntensity: 0.7, roughness: 0.05, clearcoat: 1 }),
      pupil: new THREE.MeshBasicMaterial({ color: '#050505' }),
      nose: new THREE.MeshStandardMaterial({ color: def.coat.kind === 'tortoiseshell' ? '#1a0d0a' : '#4a3030', roughness: 0.4 }),
      inner: new THREE.MeshStandardMaterial({ color: '#3a201a', roughness: 0.8 }),
      collar: new THREE.MeshPhysicalMaterial({ color: def.accent, metalness: 1, roughness: 0.25 }),
    };
  }, [def, emissive]);

  const legL = 0.13 * def.legRatio;
  const bodyY = legL + 0.075;
  const headR = 0.07 * def.headRatio;

  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const tail = useRef<(THREE.Group | null)[]>([]);
  const ears = useRef<(THREE.Mesh | null)[]>([]);
  const phase = useRef(0);
  const blink = useRef({ t: 0, next: 2 });
  const eyes = useRef<THREE.Group>(null);
  const smooth = useRef({ pitch: 0, crouch: 0, sit: 0, sniff: 0, look: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.08);
    const t = performance.now() / 1000;
    const sp = rt.speed;
    const sc = def.scale;
    phase.current += dt * (sp / sc) * 9.5;
    const ph = phase.current;
    const moving = sp > 0.05;
    const run = rt.anim === 'run';
    const amp = Math.min(0.75, (sp / sc) * 0.55) * (run ? 1.1 : 1);

    const sm = smooth.current;
    const k = 1 - Math.exp(-dt * 10);
    const targetSit = rt.anim === 'sit' ? 1 : 0;
    const targetSniff = rt.anim === 'sniff' || rt.anim === 'peek' ? 1 : 0;
    let targetPitch = 0;
    let targetCrouch = 0;
    if (rt.anim === 'jump') {
      const j = rt.jumpT;
      targetPitch = j < 0.15 ? 0.1 : j < 0.55 ? -0.45 : 0.35;
      targetCrouch = j < 0.15 ? 0.5 : j > 0.9 ? 0.4 : 0;
    }
    if (rt.anim === 'stretch') {
      targetPitch = 0.25 + Math.sin(rt.animT * 2) * 0.1;
      targetCrouch = 0.3;
    }
    sm.sit += (targetSit - sm.sit) * k;
    sm.sniff += (targetSniff - sm.sniff) * k;
    sm.pitch += (targetPitch - sm.pitch) * k;
    sm.crouch += (targetCrouch - sm.crouch) * k;

    if (root.current) {
      root.current.position.copy(rt.pos);
      root.current.rotation.y = rt.yaw;
      if (rt.anim === 'spin') root.current.rotation.y += rt.animT * 9;
    }
    if (body.current) {
      const bob = moving ? Math.abs(Math.sin(ph)) * 0.012 * (run ? 1.6 : 1) : Math.sin(t * 2.2) * 0.003;
      body.current.position.y = bodyY + bob - sm.crouch * 0.05 - sm.sit * 0.02;
      body.current.rotation.x = sm.pitch - sm.sit * 0.55 + sm.sniff * 0.12;
      body.current.scale.y = 1 + Math.sin(t * 2.2) * 0.012;
    }
    if (head.current) {
      const lookIdle = !moving && rt.anim === 'idle' ? Math.sin(t * 0.6) * 0.5 + Math.sin(t * 1.7) * 0.15 : 0;
      head.current.rotation.y = lookIdle;
      head.current.rotation.x = sm.sniff * 0.6 + Math.sin(t * 7) * 0.04 * sm.sniff + sm.sit * 0.45 - sm.pitch * 0.5;
      head.current.position.z = 0.21 + sm.sniff * 0.03;
      head.current.position.y = 0.085 - sm.sniff * 0.08 + sm.sit * 0.02;
    }
    // legs: 0 FL, 1 FR, 2 BL, 3 BR
    legs.current.forEach((g, i) => {
      if (!g) return;
      const front = i < 2;
      const off = i === 0 || i === 3 ? 0 : Math.PI;
      let rx = moving ? Math.sin(ph + off + (front ? 0 : run ? 0.6 : 0)) * amp : 0;
      if (rt.anim === 'jump') rx = rt.jumpT < 0.5 ? (front ? -0.9 : 0.9) : front ? 0.6 : -0.5;
      if (!front) rx += sm.sit * 1.25;
      if (front) rx -= sm.sit * 0.55;
      g.rotation.x = rx - sm.pitch;
    });
    // tail
    tail.current.forEach((g, i) => {
      if (!g) return;
      const sway = Math.sin(t * (moving ? 5 : 1.6) - i * 0.5) * (moving ? 0.12 : 0.22);
      g.rotation.y = sway;
      g.rotation.x = i === 0 ? (moving ? 1.15 : 0.75) - sm.sit * 1.7 : -0.1 + (run ? 0.06 : 0) + sm.sit * 0.12;
    });
    // ears twitch
    ears.current.forEach((e, i) => {
      if (!e) return;
      const tw = Math.sin(t * 13 + i) > 0.985 ? 0.4 : 0;
      e.rotation.z = (i === 0 ? 0.25 : -0.25) + (i === 0 ? tw : -tw);
    });
    // blink
    const b = blink.current;
    b.t += dt;
    if (eyes.current) {
      let sy = 1;
      if (b.t > b.next) {
        const p = (b.t - b.next) / 0.14;
        sy = p < 1 ? Math.abs(1 - p * 2) : 1;
        if (p >= 1) {
          b.t = 0;
          b.next = 1.5 + Math.random() * 4;
        }
      }
      eyes.current.scale.y = Math.max(0.1, sy);
    }
  });

  const legX = 0.05;
  return (
    <group ref={root} scale={def.scale}>
      <group ref={body} position={[0, bodyY, 0]}>
        {/* torso — tapered silhouette from overlapping volumes */}
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.88, 1, 1]} material={mats.fur} castShadow>
          <capsuleGeometry args={[0.06, 0.19, 8, 18]} />
        </mesh>
        <mesh position={[0, 0.008, 0.1]} scale={[0.86, 1, 1.1]} material={mats.fur} castShadow>
          <sphereGeometry args={[0.066, 22, 16]} />
        </mesh>
        <mesh position={[0, 0.012, -0.1]} scale={[0.95, 1, 1.12]} material={mats.fur} castShadow>
          <sphereGeometry args={[0.07, 22, 16]} />
        </mesh>
        <mesh position={[0, -0.018, 0]} scale={[0.8, 0.7, 1.6]} material={mats.fur}>
          <sphereGeometry args={[0.06, 18, 12]} />
        </mesh>
        {/* neck */}
        <mesh position={[0, 0.045, 0.165]} rotation={[0.9, 0, 0]} material={mats.fur} castShadow>
          <capsuleGeometry args={[0.038, 0.05, 6, 12]} />
        </mesh>
        {/* collar — brand accent, identifies character */}
        <mesh position={[0, 0.05, 0.175]} rotation={[Math.PI / 2 - 0.9, 0, 0]} material={mats.collar}>
          <torusGeometry args={[0.04, 0.005, 8, 24]} />
        </mesh>
        {/* head */}
        <group ref={head} position={[0, 0.085, 0.21]}>
          <mesh material={mats.fur} castShadow scale={[1.05, 0.92, 0.95]}>
            <sphereGeometry args={[headR, 24, 18]} />
          </mesh>
          {/* muzzle */}
          <mesh position={[0, -headR * 0.32, headR * 0.72]} material={mats.fur} scale={[1.2, 0.8, 0.9]}>
            <sphereGeometry args={[headR * 0.38, 16, 12]} />
          </mesh>
          <mesh position={[0, -headR * 0.15, headR * 1.02]} material={mats.nose}>
            <sphereGeometry args={[headR * 0.1, 10, 8]} />
          </mesh>
          {/* ears */}
          {[-1, 1].map((k, i) => (
            <group key={k} position={[k * headR * 0.55, headR * 0.72, -headR * 0.05]}>
              <mesh ref={(m) => (ears.current[i] = m)} material={mats.fur} castShadow>
                <coneGeometry args={[headR * 0.42, headR * 0.85, 4]} />
                <mesh position={[0, -0.002, headR * 0.08]} material={mats.inner} scale={0.7}>
                  <coneGeometry args={[headR * 0.38, headR * 0.7, 3]} />
                </mesh>
              </mesh>
            </group>
          ))}
          {/* eyes */}
          <group ref={eyes} position={[0, headR * 0.12, headR * 0.78]}>
            {[-1, 1].map((k) => (
              <group key={k} position={[k * headR * 0.38, 0, 0]}>
                <mesh material={mats.eye} scale={[1, 0.85, 0.6]}>
                  <sphereGeometry args={[headR * 0.2, 14, 10]} />
                </mesh>
                <mesh position={[0, 0, headR * 0.1]} material={mats.pupil} scale={[0.35, 1, 0.5]}>
                  <sphereGeometry args={[headR * 0.17, 10, 8]} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
        {/* legs */}
        {[
          [-legX, 0.12],
          [legX, 0.12],
          [-legX, -0.12],
          [legX, -0.12],
        ].map(([x, z], i) => (
          <group key={i} ref={(g) => (legs.current[i] = g)} position={[x, -0.02, z]}>
            <mesh position={[0, -legL / 2, 0]} material={mats.fur} castShadow>
              <capsuleGeometry args={[i < 2 ? 0.019 : 0.021, legL - 0.03, 4, 10]} />
            </mesh>
            <mesh position={[0, -0.01, 0]} scale={[0.7, 1.1, i < 2 ? 0.8 : 1.15]} material={mats.fur} castShadow>
              <sphereGeometry args={[i < 2 ? 0.032 : 0.042, 12, 10]} />
            </mesh>
            <mesh position={[0, -legL + 0.006, 0.012]} material={mats.fur} scale={[1, 0.6, 1.3]}>
              <sphereGeometry args={[0.024, 10, 8]} />
            </mesh>
          </group>
        ))}
        {/* tail chain */}
        <group position={[0, 0.04, -0.18]}>
          <TailChain mats={mats.fur} refs={tail} n={9} />
        </group>
      </group>
    </group>
  );
}

function TailChain({ mats, refs, n }: { mats: THREE.Material; refs: React.MutableRefObject<(THREE.Group | null)[]>; n: number }) {
  const seg = 0.032;
  const build = (i: number): JSX.Element | null => {
    if (i >= n) return null;
    const r = 0.019 * (1 - i / (n * 1.8));
    return (
      <group ref={(g) => (refs.current[i] = g)} position={[0, 0, i === 0 ? 0 : -seg]}>
        <mesh position={[0, 0, -seg / 2]} rotation={[Math.PI / 2, 0, 0]} material={mats} castShadow>
          <capsuleGeometry args={[r, seg, 4, 8]} />
        </mesh>
        {build(i + 1)}
      </group>
    );
  };
  return build(0);
}
