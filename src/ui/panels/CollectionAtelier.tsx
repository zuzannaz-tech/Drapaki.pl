import * as THREE from 'three';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls, Sparkles } from '@react-three/drei';
import { motion } from 'framer-motion';
import { COLLECTION, ITEM, assemblyHeight, checkAssembly, hasModel, layout, type CollectionId } from '../../data/collection';
import { memoriesFor } from '../../data/memories';
import { useMemory } from '../../state/memoryStore';
import { MemoryFragment, MemoryHint, useCompact } from '../memory/MemoryFragment';
import { FINISHES, MATERIALS_UNAVAILABLE, MODULE_SURFACES, SURFACE_GROUP, SURFACE_LABEL, type Surface } from '../../data/collectionMaterials';
import { useStore } from '../../state/store';
import { CollectionAssembly, CollectionModel } from '../../three/collection/CollectionAssembly';

// ─────────────────────────────────────────────────────────────
//  Atelier kolekcji: indeks modułów, duży podgląd 3D, opis,
//  dodawanie do konstrukcji; zakładka „Twoja konstrukcja” z edycją.
//  Jeden kontekst WebGL; świat w tle jest wstrzymany (Experience).
// ─────────────────────────────────────────────────────────────

const ROLE = { axis: 'Element osi', side: 'Moduł boczny' } as const;

function Loading() {
  return (
    <Html center>
      <div className="atelier__loading">ładowanie modelu…</div>
    </Html>
  );
}

function Stage({ children, target = [0, 0.22, 0], dist = 1.35 }: { children: React.ReactNode; target?: [number, number, number]; dist?: number }) {
  const [auto, setAuto] = useState(true);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{
        fov: 32,
        position: [dist * 0.75, target[1] + dist * 0.38, dist * 0.75],
        near: 0.02,
        far: 30,
      }}
      gl={{
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.0,
      }}
    >
      <color attach="background" args={['#0a0908']} />
      <ambientLight intensity={0.15} />
      <spotLight position={[1.4, 2.6, 1.6]} angle={0.5} penumbra={0.9} intensity={22} decay={1.5} color="#ffe1b8" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} />
      <spotLight position={[-1.6, 1.4, -1.4]} angle={0.7} penumbra={1} intensity={8} decay={1.5} color="#a9b9d4" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.6} color="#ffd9a6" position={[0, 3, 3]} scale={[5, 2, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#c9a24a" position={[-3, 1, 0]} rotation-y={Math.PI / 2} scale={[3, 1, 1]} />
        <Lightformer form="ring" intensity={1} color="#ffffff" position={[2, 2, -2]} scale={1} />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[3, 64]} />
        <meshStandardMaterial color="#110f0d" roughness={0.75} />
      </mesh>
      <Suspense fallback={<Loading />}>{children}</Suspense>
      <ContactShadows position={[0, 0.001, 0]} opacity={0.55} scale={3} blur={2.2} far={1.5} resolution={512} />
      <OrbitControls target={target} enablePan={false} minDistance={0.35} maxDistance={4.5} maxPolarAngle={1.52} autoRotate={auto} autoRotateSpeed={0.6} onStart={() => setAuto(false)} makeDefault />
    </Canvas>
  );
}

function ProductView({ id, hq }: { id: CollectionId; hq: boolean }) {
  if (!hasModel(id))
    return (
      <div className="atelier__missing">
        <span className="eyebrow">{ITEM[id].fileIssue ? 'Plik modelu niekompletny' : 'Model 3D niedostarczony'}</span>
        <p>{ITEM[id].fileIssue ?? `Element „${ITEM[id].label}” pojawi się tutaj po otrzymaniu pliku modelu.`} Nie pokazujemy zastępczej bryły.</p>
      </div>
    );
  return (
    <Stage key={id}>
      <CollectionModel id={id} hq={hq} dispose={hq} ground />
    </Stage>
  );
}

/** warm light falling onto the selected module (+ dust in the beam on HQ); eases the orbit target once */
function ModuleLight({ uid, hq }: { uid: string | null; hq: boolean }) {
  const assembly = useStore((s) => s.assembly);
  const p = useMemo(() => layout(assembly).find((x) => x.uid === uid), [assembly, uid]);
  const spot = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const ease = useRef(0);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  useEffect(() => {
    ease.current = 0.9;
  }, [uid]);
  useFrame((_, dt) => {
    if (!p) return;
    target.position.set(p.position[0], p.position[1] + 0.08, p.position[2]);
    if (spot.current) {
      spot.current.target = target;
      spot.current.intensity = THREE.MathUtils.lerp(spot.current.intensity, 3.5, 1 - Math.exp(-dt * 3));
    }
    if (controls && ease.current > 0) {
      ease.current -= dt;
      controls.target.lerp(target.position, 1 - Math.exp(-dt * 4));
      controls.update();
    }
  });
  if (!p) return null;
  return (
    <>
      <primitive object={target} />
      <spotLight ref={spot} position={[p.position[0] + 0.35, p.position[1] + 1.25, p.position[2] + 0.45]} angle={0.32} penumbra={0.9} decay={1.6} intensity={0} color="#ffd29a" />
      {hq && <Sparkles count={36} scale={[0.5, 0.9, 0.5]} position={[p.position[0] + 0.12, p.position[1] + 0.5, p.position[2] + 0.15]} size={1.6} speed={0.15} opacity={0.5} color="#ffe2b0" />}
    </>
  );
}

function AssemblyView({ selected, onSelect }: { selected: string | null; onSelect: (uid: string) => void }) {
  const assembly = useStore((s) => s.assembly);
  const hq = useStore((s) => s.quality) === 'high';
  const h = Math.max(0.8, assemblyHeight(assembly));
  return (
    <Stage target={[0, h * 0.5, 0]} dist={h * 1.55 + 0.6}>
      <CollectionAssembly assembly={assembly} selected={selected} onSelect={onSelect} />
      <ModuleLight uid={selected} hq={hq} />
    </Stage>
  );
}

function AssemblyEditor({ selected, onSelect }: { selected: string | null; onSelect: (uid: string | null) => void }) {
  const assembly = useStore((s) => s.assembly);
  const moveAxis = useStore((s) => s.moveAxis);
  const rotate = useStore((s) => s.rotateModule);
  const remove = useStore((s) => s.removeModule);
  const reset = useStore((s) => s.resetAssembly);
  const issues = useMemo(() => checkAssembly(assembly), [assembly]);
  const rows = [...assembly.axis].reverse();
  const Ctl = ({ uid, axis }: { uid: string; axis: boolean }) => (
    <span className="atelier__ctl">
      {axis && (
        <>
          <button onClick={() => moveAxis(uid, 1)} title="Wyżej" aria-label="Przesuń wyżej">
            ↑
          </button>
          <button onClick={() => moveAxis(uid, -1)} title="Niżej" aria-label="Przesuń niżej">
            ↓
          </button>
        </>
      )}
      <button onClick={() => rotate(uid)} title={axis ? 'Obróć o 45°' : 'Przenieś na następne wolne ramię'} aria-label="Obróć">
        ⟳
      </button>
      <button onClick={() => (remove(uid), onSelect(null))} title="Usuń" aria-label="Usuń z konstrukcji">
        ✕
      </button>
    </span>
  );
  return (
    <div className="atelier__info">
      <span className="eyebrow">Twoja konstrukcja · od góry</span>
      <ol className="atelier__stack">
        {rows.map((n) => (
          <li key={n.uid}>
            <div className={`atelier__row ${selected === n.uid ? 'is-on' : ''}`} onClick={() => onSelect(n.uid)}>
              <span className="atelier__rowname">{ITEM[n.id].label}</span>
              <small>{n.rot ? `${n.rot}°` : ''}</small>
              <Ctl uid={n.uid} axis />
            </div>
            {assembly.side
              .filter((s) => s.connector === n.uid)
              .map((s) => (
                <div key={s.uid} className={`atelier__row atelier__row--side ${selected === s.uid ? 'is-on' : ''}`} onClick={() => onSelect(s.uid)}>
                  <span className="atelier__rowname">↳ {ITEM[s.id].label}</span>
                  <small>ramię {s.arm + 1}</small>
                  <Ctl uid={s.uid} axis={false} />
                </div>
              ))}
          </li>
        ))}
      </ol>
      <ul className="atelier__issues">
        {issues.map((i, k) => (
          <li key={k} className={i.level}>
            {i.text}
          </li>
        ))}
      </ul>
      {selected && <FinishPicker uid={selected} />}
      <SavedBadge />
      <button className="btn btn--sm btn--ghost" onClick={reset}>
        ↺ Zestaw startowy
      </button>
    </div>
  );
}

/** materiały zaznaczonego modułu — osobno dla każdej powierzchni, tylko ta instancja */
function FinishPicker({ uid }: { uid: string }) {
  const assembly = useStore((s) => s.assembly);
  const setFinish = useStore((s) => s.setModuleFinish);
  const node = [...assembly.axis, ...assembly.side].find((n) => n.uid === uid);
  if (!node) return null;
  const surf = MODULE_SURFACES[node.id];
  if (!surf) return <p className="atelier__issue-file">{MATERIALS_UNAVAILABLE[node.id] ?? 'Dla tego modułu nie ma jeszcze map powierzchni.'}</p>;
  const list = (['wood', 'soft', 'metal'] as Surface[]).filter((k) => surf[k]);
  return (
    <div className="atelier__finish">
      <span className="eyebrow">Materiały · {ITEM[node.id].label}</span>
      {list.map((k) => {
        const kind = k === 'soft' ? surf.soft?.kind : undefined;
        const group = SURFACE_GROUP(k, kind);
        const cur = node.finish?.[k] ?? null;
        return (
          <div key={k} className="atelier__surface">
            <small>{SURFACE_LABEL(k, kind)}</small>
            <div className="atelier__swatches" role="radiogroup" aria-label={SURFACE_LABEL(k, kind)}>
              <button role="radio" aria-checked={cur === null} className={`swatch swatch--orig ${cur === null ? 'is-on' : ''}`} onClick={() => setFinish(uid, k, null)} title="Oryginał z modelu">
                <span>Oryginał</span>
              </button>
              {FINISHES.filter((f) => f.group === group).map((f) => (
                <button key={f.id} role="radio" aria-checked={cur === f.id} className={`swatch ${cur === f.id ? 'is-on' : ''}`} onClick={() => setFinish(uid, k, f.id)} title={f.label}>
                  <i style={{ background: f.color }} />
                  <span>{f.label}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SavedBadge() {
  const saved = useStore((s) => s.assemblySaved);
  if (!saved) return null;
  const t = new Date(saved.at);
  return (
    <p className="faint atelier__saved">
      Wersja {saved.rev} · zapisano {t.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}
    </p>
  );
}

export function CollectionAtelier() {
  const quality = useStore((s) => s.quality);
  const setPanel = useStore((s) => s.setPanel);
  const addModule = useStore((s) => s.addModule);
  const note = useStore((s) => s.assemblyNote);
  const count = useStore((s) => s.assembly.axis.length + s.assembly.side.length);
  const setFocus = useStore((s) => s.setFocus);
  const [tab, setTab] = useState<'collection' | 'build'>('collection');
  const [active, setActive] = useState<CollectionId>('HIDEOUT');
  const [selected, setSelected] = useState<string | null>(null);
  const it = ITEM[active];
  const hq = quality === 'high';
  const guide = useStore((s) => s.guide);
  const assembly = useStore((s) => s.assembly);
  const mem = useMemory();
  const compact = useCompact();
  const moduleMemories = useMemo(() => memoriesFor(active, guide), [active, guide]);
  // zmiana modułu / zakładki zamyka otwarte wspomnienie i podpowiedź
  useEffect(() => {
    useMemory.getState().close();
    useMemory.getState().dismissHint();
  }, [active, tab]);
  // zaznaczenie modułu w konstrukcji → delikatna podpowiedź (raz na moduł)
  useEffect(() => {
    if (!selected) return;
    const n = [...assembly.axis, ...assembly.side].find((x) => x.uid === selected);
    if (n) useMemory.getState().suggest(n.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  return (
    <motion.section className="atelier" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }} aria-label="Kolekcja Boska Anomalia">
      <header className="atelier__head">
        <div>
          <span className="eyebrow">Rozdział 2 · Kolekcja</span>
          <h2 className="atelier__title">Boska Anomalia</h2>
        </div>
        <div className="tabs atelier__tabs">
          <button className={`tab ${tab === 'collection' ? 'is-active' : ''}`} onClick={() => setTab('collection')}>
            Kolekcja
          </button>
          <button className={`tab ${tab === 'build' ? 'is-active' : ''}`} onClick={() => setTab('build')}>
            Twoja konstrukcja · {count}
          </button>
        </div>
        <button
          className="btn btn--sm"
          onClick={() => {
            setPanel(null);
            setFocus('structure');
          }}
        >
          Zobacz w świecie →
        </button>
      </header>

      {tab === 'collection' ? (
        <div className="atelier__body">
          <nav className="atelier__index" aria-label="Moduły kolekcji">
            {COLLECTION.map((c, i) => (
              <button key={c.id} className={`atelier__item ${active === c.id ? 'is-on' : ''} ${hasModel(c.id) ? '' : 'is-missing'}`} onClick={() => setActive(c.id)} aria-current={active === c.id}>
                <span className="atelier__num">{String(i + 1).padStart(2, '0')}</span>
                <span className="atelier__name">{c.label}</span>
                <span className="atelier__code">{c.id}</span>
                {!hasModel(c.id) && <span className="atelier__flag">{c.fileIssue ? 'plik uszkodzony' : 'brak modelu'}</span>}
                {hasModel(c.id) && c.fileIssue && <span className="atelier__flag">wersja tymczasowa</span>}
              </button>
            ))}
          </nav>
          <div className="atelier__view">
            <ProductView id={active} hq={hq} />
            <span className="atelier__hint">Przeciągnij, aby obrócić · kółko / szczypanie — przybliżenie</span>
            <MemoryHint />
            {!compact && <MemoryFragment />}
          </div>
          <div className="atelier__info">
            <span className="eyebrow">{ROLE[it.role]}</span>
            <h3 className="atelier__name-lg">{it.label}</h3>
            <span className="atelier__code">{it.id}</span>
            <p className="atelier__purpose">{it.purpose}</p>
            <dl className="kv">
              <dt>Mocowanie</dt>
              <dd>{it.role === 'axis' ? 'w osi konstrukcji' : 'na ramieniu łącznika'} (reguła robocza)</dd>
              <dt>Wymiary</dt>
              <dd>brak danych technicznych</dd>
              <dt>Model 3D</dt>
              <dd>{it.sourceFile ?? 'niedostarczony'}</dd>
            </dl>
            <button className="btn btn--gold" disabled={!hasModel(active)} onClick={() => (addModule(active), mem.suggest(active, true))}>
              Dodaj do konstrukcji
            </button>
            {moduleMemories.length > 0 && (
              <div className="atelier__memories">
                <span className="eyebrow">Wspomnienia · {moduleMemories.length}</span>
                <div className="atelier__memthumbs">
                  {moduleMemories.map((m) => (
                    <button key={m.id} className={mem.open?.id === m.id ? 'is-on' : ''} onClick={() => mem.openMemory(m)} title={m.action} aria-label={`Zobacz wspomnienie: ${m.action}`}>
                      <img src={import.meta.env.BASE_URL + m.poster} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>
                <button className="btn btn--sm btn--ghost" onClick={() => mem.openMemory(moduleMemories[0])}>
                  Zobacz wspomnienie
                </button>
                {compact && <MemoryFragment placement="inline" />}
              </div>
            )}
            {it.fileIssue && <p className="atelier__issue-file">{it.fileIssue}</p>}
            {it.spans && <p className="atelier__issue-file">Element rozpinany: w obecnym systemie mocowany jednym końcem do ramienia łącznika — mocowanie drugiego końca wymaga weryfikacji.</p>}
            {note && <p className="atelier__note">{note}</p>}
          </div>
        </div>
      ) : (
        <div className="atelier__body atelier__body--build">
          <div className="atelier__view">
            <AssemblyView selected={selected} onSelect={setSelected} />
            <span className="atelier__hint">Kliknij moduł, aby go zaznaczyć</span>
            <MemoryHint />
            {!compact && <MemoryFragment />}
          </div>
          <div className="atelier__buildcol">
            {compact && <MemoryFragment placement="inline" />}
            <AssemblyEditor selected={selected} onSelect={setSelected} />
          </div>
        </div>
      )}
    </motion.section>
  );
}
