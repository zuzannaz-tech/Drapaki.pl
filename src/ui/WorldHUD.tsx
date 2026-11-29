import { MemoryFragment, MemoryHint } from './memory/MemoryFragment';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { CHARACTERS } from '../data/characters';
import { CHAPTERS, useStore } from '../state/store';
import { camCtl, catCommands, nearPoi } from '../three/world/runtime';
import { useCurtain } from './curtain';
import { ConfiguratorPanel } from './panels/ConfiguratorPanel';
import { CollectionAtelier } from './panels/CollectionAtelier';
import { MaterialsPanel } from './panels/MaterialsPanel';
import { ProfilePanel } from './panels/ProfilePanel';
import { ProposalsPanel } from './panels/ProposalsPanel';
import { QuotePanel } from './panels/QuotePanel';

function ChapterNav() {
  const chapter = useStore((s) => s.chapter);
  const go = useStore((s) => s.goChapter);
  return (
    <nav className="chapters" aria-label="Rozdziały">
      {CHAPTERS.map((c, i) => (
        <button key={c.id} className={`chapter ${chapter === c.id ? 'is-active' : ''} ${CHAPTERS.findIndex((x) => x.id === chapter) > i ? 'is-done' : ''}`} onClick={() => go(c.id)}>
          <span className="chapter__n">{i + 1}</span>
          <span className="chapter__t">{typeof window !== 'undefined' && window.innerWidth < 980 ? c.short : c.title}</span>
        </button>
      ))}
    </nav>
  );
}

function DialogBox() {
  const dialog = useStore((s) => s.dialog);
  const character = useStore((s) => s.character)!;
  const chapter = useStore((s) => s.chapter);
  const go = useStore((s) => s.goChapter);
  const clear = useStore((s) => s.clearDialog);
  const def = CHARACTERS[character];
  const next = CHAPTERS[CHAPTERS.findIndex((c) => c.id === chapter) + 1];

  useEffect(() => {
    if (!dialog) return;
    const t = setTimeout(clear, 9000);
    return () => clearTimeout(t);
  }, [dialog, clear]);

  return (
    <div className="dialog">
      <div className="avatar" style={{ borderColor: def.accent, color: def.accent }} title={def.name}>
        {def.name[0]}
      </div>
      <AnimatePresence mode="wait">
        {dialog && (
          <motion.div key={dialog.id} className="bubble" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.45 }}>
            <div className="bubble__who" style={{ color: def.accent }}>
              {def.name}
            </div>
            <div className="bubble__text">„{dialog.text}”</div>
            <div className="bubble__actions">
              {next && (
                <button className="btn btn--sm" onClick={() => go(next.id)}>
                  Dalej: {next.title} →
                </button>
              )}
              <button className="btn btn--sm btn--ghost" onClick={clear}>
                OK
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PoiPrompt() {
  const [poi, setPoi] = useState<{ id: string | null; label: string }>({ id: null, label: '' });
  useEffect(() => {
    const t = setInterval(() => setPoi((p) => (p.id === nearPoi.id ? p : { ...nearPoi })), 150);
    return () => clearInterval(t);
  }, []);
  return (
    <AnimatePresence>
      {poi.id && (
        <motion.button className="prompt" initial={{ opacity: 0, y: 10, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 10, x: '-50%' }} onClick={() => catCommands.inspect()}>
          <span className="kbd">F</span> Sprawdź: {poi.label}
        </motion.button>
      )}
    </AnimatePresence>
  );
}

function HoldButton({ label, title, onDown, onUp, className = 'btn btn--icon' }: { label: string; title: string; onDown: () => void; onUp: () => void; className?: string }) {
  return (
    <button className={className} title={title} aria-label={title} onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={onUp} onPointerCancel={onUp}>
      {label}
    </button>
  );
}

function Controls() {
  const setHelp = useStore((s) => s.setHelp);
  return (
    <div className="controls">
      <div className="controls__label">Sterowanie</div>
      <button className="btn btn--icon" title="Wycieczka z przewodnikiem (T)" aria-label="Wycieczka" onClick={() => catCommands.tour()}>
        ✦
      </button>
      <button className="btn btn--icon" title="Skok w górę (Spacja)" aria-label="Skok" onClick={() => catCommands.jump()}>
        ⤒
      </button>
      <button className="btn btn--icon" title="Zeskocz (C)" aria-label="Zeskocz" onClick={() => catCommands.down()}>
        ⤓
      </button>
      <HoldButton label="⟲" title="Obróć kamerę w lewo (Q)" onDown={() => (camCtl.yawImpulse = 1)} onUp={() => (camCtl.yawImpulse = 0)} />
      <HoldButton label="⟳" title="Obróć kamerę w prawo (E)" onDown={() => (camCtl.yawImpulse = -1)} onUp={() => (camCtl.yawImpulse = 0)} />
      <button className="btn btn--icon" title="Pomoc / sterowanie" aria-label="Pomoc" onClick={() => setHelp(true)}>
        ?
      </button>
      <HoldButton label="＋" title="Przybliż (Z / kółko)" className="btn btn--icon hide-mobile" onDown={() => (camCtl.zoomImpulse = -1)} onUp={() => (camCtl.zoomImpulse = 0)} />
      <HoldButton label="－" title="Oddal (X / kółko)" className="btn btn--icon hide-mobile" onDown={() => (camCtl.zoomImpulse = 1)} onUp={() => (camCtl.zoomImpulse = 0)} />
      <button className="btn btn--icon hide-mobile" title="Zatrzymaj kota" aria-label="Stop" onClick={() => catCommands.stop()}>
        ■
      </button>
    </div>
  );
}

function Help() {
  const open = useStore((s) => s.helpOpen);
  const setHelp = useStore((s) => s.setHelp);
  const character = useStore((s) => s.character)!;
  const K = ({ k }: { k: string[] }) => (
    <span className="kbds">
      {k.map((x) => (
        <span className="kbd" key={x}>
          {x}
        </span>
      ))}
    </span>
  );
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="help" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setHelp(false)}>
          <motion.div className="help__card" initial={{ y: 20 }} animate={{ y: 0 }} onClick={(e) => e.stopPropagation()}>
            <span className="eyebrow">Jak się poruszać</span>
            <h3>Podążaj za {character === 'hania' ? 'Hanią' : 'Skazą'}</h3>
            <div className="help__grid">
              <K k={['W', 'A', 'S', 'D']} />
              <span>Ruch kota (strzałki też działają) · Shift — bieg</span>
              <K k={['Klik']} />
              <span>Kliknij podłogę — kot tam pójdzie · kliknij element konstrukcji — kot spróbuje na niego wskoczyć</span>
              <K k={['Spacja', 'C']} />
              <span>Skok na najbliższy wyższy poziom · zeskok</span>
              <K k={['F']} />
              <span>Sprawdź punkt zainteresowania (złote okręgi)</span>
              <K k={['Q', 'E']} />
              <span>Obrót kamery · przeciąganie myszą / palcem także</span>
              <K k={['Z', 'X']} />
              <span>Przybliżenie · kółko myszy / szczypanie</span>
              <K k={['T']} />
              <span>Wycieczka z przewodnikiem</span>
            </div>
            <button className="btn btn--gold" onClick={() => setHelp(false)}>
              Rozumiem — zaczynamy
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function WorldHUD() {
  const panel = useStore((s) => s.panel);
  const quality = useStore((s) => s.quality);
  const setQuality = useStore((s) => s.setQuality);
  const setStage = useStore((s) => s.setStage);
  const cut = useCurtain((s) => s.cut);

  return (
    <div className={`hud ${panel ? 'has-panel' : ''}`}>
      <button className="brand" onClick={() => cut(() => setStage('select'))} title="Zmień przewodnika">
        <span className="brand__mark">DRAPAKI</span>
        <span className="brand__sub">Cat Architecture Studio</span>
      </button>
      <div className="placeholder-tag">Modele kotów: tymczasowe zastępniki 3D</div>
      <div className="topbar">
        <button className="btn btn--sm" onClick={() => setQuality(quality === 'high' ? 'low' : 'high')} title="Jakość renderowania">
          {quality === 'high' ? 'HQ' : 'Lite'}
        </button>
        <button className="btn btn--sm" onClick={() => cut(() => setStage('select'))}>
          Zmień kota
        </button>
      </div>
      <ChapterNav />
      <DialogBox />
      <PoiPrompt />
      {panel !== 'collection' && (
        <>
          <MemoryHint placement="world" />
          <MemoryFragment placement="world" />
        </>
      )}
      <Controls />
      <AnimatePresence mode="wait">
        {panel === 'profile' && <ProfilePanel key="profile" />}
        {panel === 'collection' && <CollectionAtelier key="collection" />}
        {panel === 'configure' && <ConfiguratorPanel key="configure" />}
        {panel === 'materials' && <MaterialsPanel key="materials" />}
        {panel === 'proposals' && <ProposalsPanel key="proposals" />}
        {panel === 'quote' && <QuotePanel key="quote" />}
      </AnimatePresence>
      <Help />
    </div>
  );
}
