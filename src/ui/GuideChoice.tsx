import { AnimatePresence, motion } from 'framer-motion';
import { Suspense, lazy, useEffect, useState } from 'react';
import { CHARACTERS } from '../data/characters';
import { PEDESTAL_ANCHORS } from '../data/introManifest';
import type { CharacterId } from '../data/types';
import { emitGuideEvent } from '../lib/guideEvents';
import { useStore } from '../state/store';
import { useCurtain } from './curtain';
import { filmCtl } from './FilmIntro';

// ─────────────────────────────────────────────────────────────
//  Wybór przewodnika na podestach z finału filmu (etap 2).
//  Renderowane WEWNĄTRZ #film-stage, więc pozycje w % kadru
//  pokrywają się z filmem. Warstwa 3D: PedestalScene (lazy).
// ─────────────────────────────────────────────────────────────

const PedestalScene = lazy(() => import('../three/pedestal/PedestalScene'));
const ORDER: CharacterId[] = ['hania', 'skaza'];
const SIDE: Record<CharacterId, 'left' | 'right'> = { hania: 'left', skaza: 'right' };
const ROLE: Record<CharacterId, string> = { hania: 'Mała arystokratka', skaza: 'Koci labrador' };

export function GuideChoice() {
  const guide = useStore((s) => s.guide);
  const setGuide = useStore((s) => s.setGuide);
  const quality = useStore((s) => s.quality);
  const chooseCharacter = useStore((s) => s.chooseCharacter);
  const setRevealed = useStore((s) => s.setIntroRevealed);
  const cut = useCurtain((s) => s.cut);
  const [shown, setShown] = useState<Record<CharacterId, boolean>>({ hania: false, skaza: false });
  const ready = shown.hania && shown.skaza;
  const calib = typeof location !== 'undefined' && /calib/.test(location.search + location.hash);

  useEffect(() => {
    if (ready) emitGuideEvent('catsRevealed', undefined);
  }, [ready]);

  // keyboard: ← / → or 1 / 2 pick a guide (labels are also focusable buttons)
  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === '1') setGuide('hania');
      if (e.key === 'ArrowRight' || e.key === '2') setGuide('skaza');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, setGuide]);

  const pick = (id: CharacterId) => ready && setGuide(id);

  return (
    <div className="guide" data-ready={ready}>
      {/* pedestal light swells softly before the cats appear */}
      {ORDER.map((id) => {
        const a = PEDESTAL_ANCHORS[SIDE[id]];
        return (
          <div
            key={id}
            className={`guide__glow ${guide === id ? 'is-on' : ''}`}
            style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.width * 130}%` }}
          />
        );
      })}

      <Suspense fallback={null}>
        <PedestalScene hq={quality === 'high'} guide={guide} onPick={pick} onShown={(id) => setShown((s) => ({ ...s, [id]: true }))} calib={calib} />
      </Suspense>

      <AnimatePresence>
        {ready &&
          ORDER.map((id) => {
            const a = PEDESTAL_ANCHORS[SIDE[id]];
            return (
              <motion.button
                key={id}
                className={`guide__label ${guide === id ? 'is-on' : ''}`}
                data-side={SIDE[id]}
                style={{ left: `${a.x * 100}%` }}
                onClick={() => setGuide(id)}
                aria-pressed={guide === id}
                aria-label={`Wybierz przewodnika: ${CHARACTERS[id].name}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, delay: id === 'hania' ? 0 : 0.15 }}
              >
                <span className="guide__name">{CHARACTERS[id].name}</span>
                <span className="guide__role">{ROLE[id]}</span>
              </motion.button>
            );
          })}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {ready && (
          <motion.div key={guide ?? 'none'} className="guide__hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
            {guide ? (
              <>
                <span>
                  Przewodnik: <b>{CHARACTERS[guide].name}</b>
                </span>
                <button className="guide__link" onClick={() => cut(() => chooseCharacter(guide))}>
                  Wejdź do świata →
                </button>
              </>
            ) : (
              <span>Dotknij kota, aby wybrać przewodnika</span>
            )}
            <button
              className="guide__link guide__replay"
              onClick={() => {
                setRevealed(false);
                filmCtl.replay();
              }}
              title="Odtwórz intro ponownie"
              aria-label="Odtwórz intro ponownie"
            >
              ↺
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
