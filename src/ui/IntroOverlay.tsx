import { motion } from 'framer-motion';
import { useEffect } from 'react';
import { useStore } from '../state/store';
import { filmCtl } from './FilmIntro';

// Nakładka filmowego intro: podczas filmu wyłącznie „Pomiń”, po finale
// tylko przejście dalej i ponowne odtworzenie — kadr z podestami pozostaje czysty.
export function IntroOverlay() {
  const revealed = useStore((s) => s.introRevealed);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!revealed && (e.key === 'Escape' || e.key === ' ')) filmCtl.skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed]);

  return (
    <div className="intro">
      {!revealed && (
        <motion.button className="btn btn--ghost btn--sm intro__skip" onClick={() => filmCtl.skip()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }}>
          Pomiń intro ↠
        </motion.button>
      )}
    </div>
  );
}
