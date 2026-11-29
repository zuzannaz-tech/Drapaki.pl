import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { useStore } from '../state/store';
import { filmCtl } from './FilmIntro';

// Nakładka filmowego intro: podczas filmu wyłącznie „Pomiń”, po finale
// tylko przejście dalej i ponowne odtworzenie — kadr z podestami pozostaje czysty.
export function IntroOverlay() {
  const revealed = useStore((s) => s.introRevealed);
  const setRevealed = useStore((s) => s.setIntroRevealed);
  const setStage = useStore((s) => s.setStage);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!revealed && (e.key === 'Escape' || e.key === ' ')) filmCtl.skip();
      if (revealed && e.key === 'Enter') setStage('select');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed, setStage]);

  const replay = () => {
    setRevealed(false);
    filmCtl.replay();
  };

  return (
    <div className="intro">
      {!revealed && (
        <motion.button className="btn btn--ghost btn--sm intro__skip" onClick={() => filmCtl.skip()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }}>
          Pomiń intro ↠
        </motion.button>
      )}
      <AnimatePresence>
        {revealed && (
          <motion.div className="intro__end" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.8, duration: 1.2 } }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
            <button className="btn btn--gold" onClick={() => setStage('select')}>
              Enter their world
            </button>
            <button className="btn btn--ghost btn--icon" onClick={replay} title="Odtwórz intro ponownie" aria-label="Odtwórz intro ponownie">
              ↺
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
