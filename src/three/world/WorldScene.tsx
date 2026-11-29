import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, MeshReflectorMaterial, Sparkles } from '@react-three/drei';
import { CHARACTERS } from '../../data/characters';
import { METALS, WOODS } from '../../data/materials';
import type { MetalId, WoodId } from '../../data/types';
import { useStore } from '../../state/store';
import { CatAvatar } from '../characters/CatAvatar';
import { makeMaterials } from '../materials/MaterialLibrary';
import { Structure } from '../structure/Structure';
import { CollectionAssembly, assemblyNavigation } from '../collection/CollectionAssembly';
import { CatController, moveTarget, perchRequest, poiRequest } from './CatController';
import { FollowCamera } from './FollowCamera';
import { highestPost, type Placed, type Poi } from './navigation';
import { catRt, nearPoi, resetRuntime } from './runtime';
import { MATERIAL_GALLERY_POS, SHOWROOM, STATIC_POIS } from './showroom';
import { NeuralNetwork } from '../intro/NeuralNetwork';

// ─────────────────────────────────────────────────────────────
//  Świat 3D: galeria-showroom, edytowalna konstrukcja w centrum,
//  eksponaty, galeria materiałów, kot + kamera GTA.
// ─────────────────────────────────────────────────────────────

function Floor({ hq }: { hq: boolean }) {
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    moveTarget.x = e.point.x;
    moveTarget.z = e.point.z;
    moveTarget.active = true;
    useStore.getState().select(null);
  };
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={onClick}>
        <circleGeometry args={[14, 96]} />
        {hq ? (
          <MeshReflectorMaterial
            blur={[400, 120]}
            resolution={512}
            mixBlur={1}
            mixStrength={1.6}
            roughness={0.85}
            depthScale={1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#0a0a0b"
            metalness={0.6}
            mirror={0.5}
          />
        ) : (
          <meshStandardMaterial color="#0c0c0d" roughness={0.6} metalness={0.3} />
        )}
      </mesh>
      {/* inlaid brass rings */}
      {[1.6, 3.9, 6.4].map((r, i) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002 + i * 0.0005, 0]}>
          <ringGeometry args={[r, r + 0.012, 160]} />
          <meshBasicMaterial color="#8a6a2e" transparent opacity={0.55 - i * 0.12} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function PoiMarker({ poi, accent }: { poi: Poi; accent: string }) {
  const ring = useRef<THREE.Mesh>(null);
  const [near, setNear] = useState(false);
  useFrame(({ clock }) => {
    const n = nearPoi.id === poi.id;
    if (n !== near) setNear(n);
    if (ring.current) {
      const s = 1 + Math.sin(clock.elapsedTime * 2.2 + poi.x) * 0.06 + (n ? 0.12 : 0);
      ring.current.scale.setScalar(s);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = n ? 0.95 : 0.45;
    }
  });
  const go = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    poiRequest.id = poi.id;
  };
  const r = poi.id === 'structure' ? 1.05 : 0.75;
  return (
    <group position={[poi.x, 0.004, poi.z]}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} onClick={go}>
        <ringGeometry args={[r, r + 0.025, 96]} />
        <meshBasicMaterial color={accent} transparent opacity={0.5} toneMapped={false} />
      </mesh>
      <Html position={[0, poi.y + 0.9 + (poi.id === 'structure' ? 1.6 : 0), 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`poi-label ${near ? 'is-near' : ''}`}>
          <span className="poi-dot" />
          {poi.label}
        </div>
      </Html>
    </group>
  );
}

const WOOD_SAMPLES: WoodId[] = ['birch', 'oak', 'oak-smoked', 'walnut', 'oak-black'];
const METAL_SAMPLES: MetalId[] = ['black', 'brass', 'gold-brushed', 'chrome'];

function MaterialGallery({ hq }: { hq: boolean }) {
  const setMaterial = useStore((s) => s.setMaterial);
  const sel = useStore((s) => s.config.materials);
  const woodMats = useMemo(() => WOOD_SAMPLES.map((w) => makeMaterials({ wood: w, metal: 'black', fabric: 'boucle-ivory', rope: 'sisal-natural' }, hq).wood), [hq]);
  const metalMats = useMemo(() => METAL_SAMPLES.map((m) => makeMaterials({ wood: 'oak', metal: m, fabric: 'boucle-ivory', rope: 'sisal-natural' }, hq).metal), [hq]);
  const plinth = useMemo(() => new THREE.MeshStandardMaterial({ color: '#111113', roughness: 0.4, metalness: 0.4 }), []);
  const [hover, setHover] = useState<string | null>(null);
  const pick = (fn: () => void) => (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    fn();
  };
  return (
    <group position={MATERIAL_GALLERY_POS} rotation={[0, -0.6, 0]}>
      {WOOD_SAMPLES.map((w, i) => {
        const x = (i - 2) * 0.32;
        const active = sel.wood === w;
        return (
          <group key={w} position={[x, 0, 0.2]}>
            <mesh position={[0, 0.3, 0]} material={plinth} castShadow receiveShadow>
              <boxGeometry args={[0.24, 0.6, 0.24]} />
            </mesh>
            <mesh
              position={[0, 0.66 + (active ? 0.03 : 0), 0]}
              rotation={[0, 0.5, 0]}
              material={woodMats[i]}
              castShadow
              onClick={pick(() => setMaterial('wood', w))}
              onPointerOver={(e) => (e.stopPropagation(), setHover(w))}
              onPointerOut={() => setHover(null)}
            >
              <boxGeometry args={[0.18, 0.1, 0.12]} />
            </mesh>
            {(hover === w || active) && (
              <Html position={[0, 0.86, 0]} center style={{ pointerEvents: 'none' }}>
                <div className={`sample-label ${active ? 'is-active' : ''}`}>{WOODS[w].label}</div>
              </Html>
            )}
          </group>
        );
      })}
      {METAL_SAMPLES.map((m, i) => {
        const x = (i - 1.5) * 0.32;
        const active = sel.metal === m;
        return (
          <group key={m} position={[x, 0, -0.25]}>
            <mesh position={[0, 0.45, 0]} material={plinth} castShadow receiveShadow>
              <boxGeometry args={[0.2, 0.9, 0.2]} />
            </mesh>
            <mesh
              position={[0, 0.98 + (active ? 0.03 : 0), 0]}
              material={metalMats[i]}
              castShadow
              onClick={pick(() => setMaterial('metal', m))}
              onPointerOver={(e) => (e.stopPropagation(), setHover(m))}
              onPointerOut={() => setHover(null)}
            >
              <sphereGeometry args={[0.07, 32, 24]} />
            </mesh>
            {(hover === m || active) && (
              <Html position={[0, 1.15, 0]} center style={{ pointerEvents: 'none' }}>
                <div className={`sample-label ${active ? 'is-active' : ''}`}>{METALS[m].label}</div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

function SweepLight() {
  const l = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.25;
    if (l.current) l.current.position.set(Math.cos(t) * 3.2, 2.4 + Math.sin(t * 2) * 0.4, Math.sin(t) * 3.2);
  });
  return <pointLight ref={l} color="#e8b45e" intensity={6} distance={7} decay={1.6} />;
}

function Lighting({ hq }: { hq: boolean }) {
  return (
    <>
      <ambientLight intensity={0.12} />
      <hemisphereLight args={['#3a3226', '#050505', 0.35]} />
      <spotLight
        position={[2.5, 6, 3.5]}
        angle={0.55}
        penumbra={0.8}
        intensity={90}
        color="#ffe2b0"
        castShadow={hq}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
        decay={1.8}
      />
      <spotLight position={[-4, 4, -3]} angle={0.7} penumbra={1} intensity={40} color="#8fa6c9" decay={1.8} />
      <SweepLight />
      <Environment resolution={hq ? 256 : 64} frames={1}>
        <Lightformer form="rect" intensity={2.2} color="#ffd9a0" position={[0, 5, -6]} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#c9a24a" position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[8, 1, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#ffffff" position={[5, 4, 4]} scale={2} />
        <Lightformer form="rect" intensity={0.6} color="#6f86ad" position={[0, -2, 6]} scale={[10, 1, 1]} />
      </Environment>
    </>
  );
}

export function WorldScene() {
  const character = useStore((s) => s.character)!;
  const config = useStore((s) => s.config);
  const quality = useStore((s) => s.quality);
  const selectedId = useStore((s) => s.selectedId);
  const panel = useStore((s) => s.panel);
  const hq = quality === 'high';
  const def = CHARACTERS[character];

  useEffect(() => resetRuntime(), [character]);

  const buildMode = useStore((s) => s.buildMode);
  const assembly = useStore((s) => s.assembly);
  const fromCollection = buildMode === 'collection';
  const placed: Placed[] = useMemo(
    () => (fromCollection ? SHOWROOM : [{ key: 'main', config, offset: [0, 0, 0], label: config.name }, ...SHOWROOM]),
    [config, fromCollection],
  );
  const extra = useMemo(() => (fromCollection ? assemblyNavigation(assembly) : undefined), [assembly, fromCollection]);

  const pois: Poi[] = useMemo(
    () => [{ id: 'structure', label: fromCollection ? 'Twoja konstrukcja — kolekcja Boska Anomalia' : config.name, x: 0, z: 0, y: fromCollection ? 0.9 : Math.min(1.4, highestPost(config) * 0.006), who: 'both', camDist: 3.4 }, ...STATIC_POIS],
    [config, fromCollection],
  );

  const onSelect = (id: string | null) => {
    const st = useStore.getState();
    if (st.panel === 'configure' || st.panel === 'materials') {
      st.select(id);
      return;
    }
    if (id) {
      perchRequest.id = `main:${id}`;
      st.setFocus('structure');
    }
  };

  return (
    <>
      <color attach="background" args={['#050505']} />
      <fog attach="fog" args={['#050505', 7, 18]} />
      <Lighting hq={hq} />
      <Floor hq={hq} />
      <NeuralNetwork radius={9} count={hq ? 7 : 4} progress={1} opacity={0.35} y={-0.01} flat />
      <Sparkles count={hq ? 160 : 50} scale={[12, 4, 12]} position={[0, 2, 0]} size={2.2} speed={0.25} color="#d9b46a" opacity={0.6} />

      {fromCollection ? (
        <CollectionAssembly assembly={assembly} onSelect={onSelect} />
      ) : (
        <Structure config={config} hq={hq} selectedId={panel === 'configure' || panel === 'materials' ? selectedId : null} onSelect={onSelect} />
      )}
      {SHOWROOM.map((p) => (
        <Structure key={p.key} config={p.config} hq={hq} position={p.offset} context={false} />
      ))}
      <MaterialGallery hq={hq} />
      {pois.map((p) => (
        <PoiMarker key={p.id} poi={p} accent={def.accent} />
      ))}

      <CatAvatar def={def} rt={catRt} />
      <CatShadowBlob />
      <CatController character={character} placed={placed} pois={pois} extra={extra} />
      <FollowCamera pois={pois} />

      <ContactShadows position={[0, 0.003, 0]} opacity={0.65} scale={14} blur={2.4} far={3} resolution={hq ? 1024 : 256} frames={hq ? Infinity : 1} />
    </>
  );
}

/** cheap soft blob under the cat (helps read height while jumping) */
function CatShadowBlob() {
  const m = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.7)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  useFrame(() => {
    if (!m.current) return;
    m.current.position.set(catRt.pos.x, 0.006, catRt.pos.z);
    const s = Math.max(0.2, 0.5 - catRt.pos.y * 0.15);
    m.current.scale.set(s, s, s);
  });
  return (
    <mesh ref={m} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}
