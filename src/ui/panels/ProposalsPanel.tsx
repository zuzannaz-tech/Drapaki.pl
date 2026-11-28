import { Suspense, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { FABRICS, METALS, ROPES, WOODS } from '../../data/materials';
import { MOUNTS } from '../../data/modules';
import { aiImageStatus, buildPrompt } from '../../lib/aiImage';
import type { Proposal } from '../../lib/generator';
import { fmtPLN } from '../../lib/pricing';
import { useStore } from '../../state/store';
import { Structure } from '../../three/structure/Structure';
import { Panel } from './Panel';

function frame(p: Proposal) {
  const h = p.dims.h / 100;
  const w = Math.max(p.dims.w, p.dims.d) / 100;
  const dist = Math.max(h, w) * 1.35 + 0.6;
  return { h, pos: [dist * 0.7, h * 0.75 + 0.3, dist] as [number, number, number] };
}

function PreviewStage({ p }: { p: Proposal }) {
  return (
    <>
      <ambientLight intensity={0.25} />
      <spotLight position={[2, 4, 3]} intensity={50} angle={0.6} penumbra={0.8} color="#ffe2b0" decay={1.8} />
      <spotLight position={[-3, 2, -2]} intensity={15} angle={0.8} penumbra={1} color="#8fa6c9" decay={1.8} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={2} color="#ffd9a0" position={[0, 4, -4]} scale={[8, 2, 1]} />
        <Lightformer form="ring" intensity={1.4} color="#ffffff" position={[3, 2, 3]} scale={1.5} />
      </Environment>
      <Structure config={p.config} hq={false} context={p.config.mount === 'wall-system'} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4, 48]} />
        <meshStandardMaterial color="#0b0a09" roughness={0.6} />
      </mesh>
    </>
  );
}

/** Live, orbitable preview — only ONE at a time (WebGL contexts are limited). */
function LivePreview({ p }: { p: Proposal }) {
  const f = frame(p);
  return (
    <Canvas dpr={[1, 1.5]} frameloop="demand" camera={{ fov: 35, position: f.pos, near: 0.05, far: 30 }}>
      <Suspense fallback={null}>
        <PreviewStage p={p} />
        <OrbitControls target={[0, f.h * 0.45, 0]} enablePan={false} enableZoom={false} minPolarAngle={0.3} maxPolarAngle={1.45} />
      </Suspense>
    </Canvas>
  );
}

/** Renders every proposal once in a single hidden context and returns still images. */
function SnapshotRig({ proposals, onShot }: { proposals: Proposal[]; onShot: (id: string, url: string) => void }) {
  const [i, setI] = useState(0);
  const p = proposals[i];
  if (!p) return null;
  return (
    <div style={{ position: 'fixed', left: -2000, top: 0, width: 440, height: 460, pointerEvents: 'none' }} aria-hidden>
      <Canvas dpr={1} gl={{ preserveDrawingBuffer: true }} camera={{ fov: 35, near: 0.05, far: 30 }}>
        <Suspense fallback={null}>
          <PreviewStage p={p} key={`stage-${p.id}`} />
          <Shooter key={p.id} p={p} onDone={(url) => (onShot(p.id, url), setI((n) => n + 1))} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function Shooter({ p, onDone }: { p: Proposal; onDone: (url: string) => void }) {
  const n = useRef(0);
  const done = useRef(false);
  useFrame(({ gl, scene, camera }) => {
    const f = frame(p);
    camera.position.set(...f.pos);
    camera.lookAt(0, f.h * 0.45, 0);
    if (done.current) return;
    if (++n.current < 4) return; // let textures / env upload
    gl.render(scene, camera);
    done.current = true;
    onDone(gl.domElement.toDataURL('image/jpeg', 0.86));
  });
  return null;
}

export function ProposalsPanel() {
  const proposals = useStore((s) => s.proposals);
  const generate = useStore((s) => s.generate);
  const choose = useStore((s) => s.chooseProposal);
  const chosen = useStore((s) => s.chosenProposal);
  const go = useStore((s) => s.goChapter);
  const say = useStore((s) => s.say);
  const setPanel = useStore((s) => s.setPanel);
  const profile = useStore((s) => s.profile);
  const character = useStore((s) => s.character);
  const [copied, setCopied] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [shots, setShots] = useState<Record<string, string>>({});
  const [rigKey, setRigKey] = useState(0);
  const pending = proposals.some((p) => !shots[`${rigKey}:${p.id}`]);
  const ai = aiImageStatus();

  const copyPrompt = async (p: Proposal) => {
    try {
      await navigator.clipboard.writeText(buildPrompt(p.config, p.description));
      setCopied(p.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied('error');
    }
  };

  return (
    <Panel
      wide
      eyebrow="Rozdział 6 · Gotowe projekty"
      title={`Propozycje dla: ${profile.name || 'twojego kota'}`}
      foot={
        <>
          <button className="btn btn--sm btn--ghost" onClick={() => (generate(), setShots({}), setLive(null), setRigKey((k) => k + 1))}>
            ↻ Przelicz z profilu
          </button>
          <button className="btn btn--sm btn--gold" onClick={() => go(6)} disabled={!chosen}>
            Do wyceny →
          </button>
        </>
      }
    >
      <p className="muted" style={{ fontSize: 12, lineHeight: 1.6, marginTop: 0 }}>
        Pięć różnych typologii konstrukcyjnych, sparametryzowanych wagą ({Math.max(profile.weightKg, profile.targetWeightKg)} kg projektowo), wiekiem, aktywnością i preferencjami kota. Kliknij miniaturę, aby obracać projekt w 3D.
      </p>
      <div className="proposals">
        {proposals.map((p) => (
          <article key={p.id} className={`proposal ${chosen === p.id ? 'is-on' : ''}`}>
            <div className="proposal__view">
              {live === p.id ? (
                <LivePreview p={p} />
              ) : shots[`${rigKey}:${p.id}`] ? (
                <button className="proposal__shot" onClick={() => setLive(p.id)} title="Kliknij, aby obracać w 3D">
                  <img src={shots[`${rigKey}:${p.id}`]} alt={`Wizualizacja 3D: ${p.name}`} />
                  <span>Obracaj 3D</span>
                </button>
              ) : (
                <div className="proposal__loading">renderowanie…</div>
              )}
              <span className="proposal__badge">{p.fit === 'hania' ? 'w stylu Hani' : p.fit === 'skaza' ? 'w stylu Skazy' : 'dla obojga'}</span>
            </div>
            <div className="proposal__body">
              <span className="eyebrow">{p.subtitle}</span>
              <h3 className="proposal__name">{p.name}</h3>
              <p className="proposal__desc">{p.description}</p>
              <dl className="kv">
                <dt>Wymiary</dt>
                <dd>
                  {p.dims.w} × {p.dims.d} × {p.dims.h} cm
                </dd>
                <dt>Mocowanie</dt>
                <dd>{MOUNTS[p.config.mount].label}</dd>
                <dt>Materiały</dt>
                <dd>
                  {WOODS[p.config.materials.wood].label} · {METALS[p.config.materials.metal].label} · {FABRICS[p.config.materials.fabric].label} · {ROPES[p.config.materials.rope].label}
                </dd>
                <dt>Moduły</dt>
                <dd>{p.modules.map((m) => `${m.label} ×${m.qty}`).join(', ')}</dd>
                <dt>Walidacja</dt>
                <dd style={{ color: p.validation.errors ? 'var(--err)' : p.validation.warnings ? 'var(--warn)' : 'var(--ok)' }}>
                  {p.validation.errors} błędów · {p.validation.warnings} uwag
                </dd>
              </dl>
              <div>
                <span className="price">
                  {fmtPLN(p.estimate.low)} – {fmtPLN(p.estimate.high)}
                </span>
                <span className="sample-flag">dane przykładowe</span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <button
                  className="btn btn--sm"
                  onClick={() => {
                    choose(p.id);
                    setPanel(null);
                    say(character === 'hania' ? `${p.name}. Obejrzę. Bez pośpiechu.` : `${p.name}! Biegnę sprawdzić!`);
                  }}
                >
                  Zobacz w świecie
                </button>
                <button
                  className="btn btn--sm btn--gold"
                  onClick={() => {
                    choose(p.id);
                    go(6);
                  }}
                >
                  Wybierz do wyceny
                </button>
                <button className="btn btn--sm btn--ghost" onClick={() => copyPrompt(p)} title="Skopiuj prompt do przyszłej wizualizacji AI">
                  {copied === p.id ? 'Skopiowano ✓' : 'Prompt AI'}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {pending && <SnapshotRig key={rigKey} proposals={proposals} onShot={(id, url) => setShots((s) => ({ ...s, [`${rigKey}:${id}`]: url }))} />}
      <div className="ai-box">
        <b>Wizualizacje AI — {ai.configured ? `dostawca: ${ai.name}` : 'wymaga integracji'}</b>
        {ai.configured
          ? 'Dostawca generowania obrazów jest skonfigurowany.'
          : 'Generowanie fotorealistycznych wizualizacji nie jest jeszcze podłączone — nic tu nie jest udawane. Architektura jest gotowa (src/lib/aiImage.ts): wystarczy endpoint serwerowy w VITE_AI_IMAGE_ENDPOINT. Przycisk „Prompt AI” kopiuje opis projektu do ręcznego użycia.'}
      </div>
    </Panel>
  );
}
