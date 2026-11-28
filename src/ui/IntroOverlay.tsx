import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { introCtl } from '../three/intro/IntroScene';

const CAPTIONS: { t: number; eyebrow: string; text: string }[] = [
  { t: 0.4, eyebrow: '01 — Detal', text: 'Szczotkowany mosiądz' },
  { t: 3.0, eyebrow: '02 — Tkanina', text: 'Bouclé napięte między słupkami' },
  { t: 5.4, eyebrow: '03 — Drewno', text: 'Dąb wędzony, ręcznie olejowany' },
  { t: 7.8, eyebrow: '04 — Forma', text: 'Organiczne, zawieszone hamaki' },
  { t: 10.0, eyebrow: '05 — Pion', text: 'Sizal od podłogi po sufit' },
];

const TITLE = ['A', 'WORLD', 'DESIGNED', 'FOR'];

export function IntroOverlay() {
  const revealed = useStore((s) => s.introRevealed);
  const setStage = useStore((s) => s.setStage);
  const [cap, setCap] = useState(-1);

  useEffect(() => {
    if (revealed) return;
    const timers = CAPTIONS.map((c, i) => setTimeout(() => setCap(i), c.t * 1000));
    return () => timers.forEach(clearTimeout);
  }, [revealed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (e.key === ' ' && !revealed)) introCtl.skip();
      if (e.key === 'Enter' && revealed) setStage('select');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed, setStage]);

  return (
    <div className="intro">
      {!revealed && (
      <AnimatePresence mode="wait">
        {cap >= 0 && (
          <motion.div
            key={cap}
            className="intro__caption"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <span className="eyebrow">{CAPTIONS[cap].eyebrow}</span>
            <span className="serif">{CAPTIONS[cap].text}</span>
          </motion.div>
        )}
      </AnimatePresence>
      )}

      {!revealed && (
        <motion.button className="btn btn--ghost btn--sm intro__skip" onClick={() => introCtl.skip()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}>
          Pomiń intro ↠
        </motion.button>
      )}

      <AnimatePresence>
        {revealed && (
          <motion.div className="intro__hero" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.6 } }} transition={{ duration: 1.2 }}>
            <motion.span className="eyebrow" initial={{ opacity: 0, letterSpacing: '0.6em' }} animate={{ opacity: 1, letterSpacing: '0.32em' }} transition={{ duration: 1.6 }}>
              Cat Architecture Studio · Hania &amp; Skaza
            </motion.span>
            <h1 className="intro__title">
              {TITLE.map((w, i) => (
                <motion.span key={w} initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.25 + i * 0.14, duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}>
                  {w}&nbsp;
                </motion.span>
              ))}
              <br />
              <motion.em initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.95, duration: 1.2, ease: [0.2, 0.7, 0.2, 1] }}>
                THEM.
              </motion.em>
            </h1>
            <motion.p className="intro__lead" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4, duration: 1 }}>
              Architektura z drewna, metalu i tkaniny — projektowana pod wagę, charakter i nawyki konkretnego kota. Oprowadzą cię Hania i Skaza.
            </motion.p>
            <motion.button className="btn btn--gold" onClick={() => setStage('select')} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.7, duration: 0.8 }}>
              Enter their world
            </motion.button>
            <motion.div className="scroll-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4 }}>
              Ruch myszy porusza kamerą · Enter
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
