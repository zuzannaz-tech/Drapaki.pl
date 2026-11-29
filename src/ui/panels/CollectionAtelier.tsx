import * as THREE from 'three';
import { Suspense, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from '@react-three/drei';
import { motion } from 'framer-motion';
import { COLLECTION, ITEM, assemblyHeight, checkAssembly, hasModel, type CollectionId } from '../../data/collection';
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

function AssemblyView({ selected, onSelect }: { selected: string | null; onSelect: (uid: string) => void }) {
  const assembly = useStore((s) => s.assembly);
  const h = Math.max(0.8, assemblyHeight(assembly));
  return (
    <Stage target={[0, h * 0.5, 0]} dist={h * 1.55 + 0.6}>
      <CollectionAssembly assembly={assembly} selected={selected} onSelect={onSelect} />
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
      <button className="btn btn--sm btn--ghost" onClick={reset}>
        ↺ Zestaw startowy
      </button>
    </div>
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
            <button className="btn btn--gold" disabled={!hasModel(active)} onClick={() => addModule(active)}>
              Dodaj do konstrukcji
            </button>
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
          </div>
          <AssemblyEditor selected={selected} onSelect={setSelected} />
        </div>
      )}
    </motion.section>
  );
}
