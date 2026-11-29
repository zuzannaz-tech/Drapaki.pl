import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ITEM } from '../../data/collection';
import { useMemory } from '../../state/memoryStore';

const NAME = { hania: 'Hania', skaza: 'Skaza' } as const;
const COMPACT = '(max-width: 980px)';

/** wąski ekran: wspomnienie w kolumnie informacji (inline), nie nad małym widokiem 3D */
export function useCompact() {
  const [c, setC] = useState(() => typeof window !== 'undefined' && window.matchMedia(COMPACT).matches);
  useEffect(() => {
    const m = window.matchMedia(COMPACT);
    const f = () => setC(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return c;
}

/**
 * Fragment wspomnienia — miękka, półprzezroczysta nakładka w rogu widoku.
 * Jeden film naraz, wyciszony, bez pętli; po końcu zatrzymuje się, można
 * odtworzyć ponownie, po chwili sam wygasa. Zamknięcie zwalnia dekoder.
 */
export function MemoryFragment({ placement = 'view' }: { placement?: 'view' | 'world' | 'inline' }) {
  const open = useMemory((s) => s.open);
  const close = useMemory((s) => s.close);
  const video = useRef<HTMLVideoElement>(null);
  const fig = useRef<HTMLElement>(null);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    setEnded(false);
    const v = video.current;
    if (!v || !open) return;
    v.muted = true;
    if (placement === 'inline') setTimeout(() => fig.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 120);
    v.play().catch(() => setEnded(true));
    return () => {
      v.pause();
      v.removeAttribute('src');
      v.load(); // zwalnia bufor dekodera
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!ended) return;
    const t = setTimeout(close, 10000);
    return () => clearTimeout(t);
  }, [ended, close]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, close]);

  const base = import.meta.env.BASE_URL;
  const tall = open && (open.aspect === '3:4' || open.aspect === '1:1');
  return (
    <AnimatePresence>
      {open && (
        <motion.figure
          key={open.id}
          ref={fig}
          className={`memory memory--${placement} ${tall ? 'memory--tall' : ''}`}
          initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: 8, filter: 'blur(4px)', transition: { duration: 0.9 } }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          aria-label="Wspomnienie"
          data-memory={open.id}
        >
          <div className={`memory__frame ${ended ? 'is-ended' : ''}`}>
            <video
              ref={video}
              src={base + open.file}
              poster={base + open.poster}
              muted
              playsInline
              preload="metadata"
              onEnded={() => setEnded(true)}
              disablePictureInPicture
            />
            <span className="memory__grain" aria-hidden />
          </div>
          <figcaption>
            <span className="memory__eyebrow">
              Wspomnienie · {open.cats.length ? open.cats.map((c) => NAME[c]).join(' i ') : 'pracownia'} · {open.modules.map((m) => ITEM[m].label).join(', ')}
            </span>
            <span className="memory__text">{open.action}</span>
            {open.aiGenerated === true && <span className="memory__ai">materiał wygenerowany</span>}
          </figcaption>
          <div className="memory__ctl">
            {ended && (
              <button
                onClick={() => {
                  const v = video.current;
                  if (!v) return;
                  setEnded(false);
                  v.currentTime = 0;
                  v.play().catch(() => setEnded(true));
                }}
              >
                ↺ Jeszcze raz
              </button>
            )}
            <button onClick={close} aria-label="Zamknij wspomnienie">
              ✕
            </button>
          </div>
        </motion.figure>
      )}
    </AnimatePresence>
  );
}

/** delikatna podpowiedź — nic nie odtwarza bez kliknięcia; wygasa sama */
export function MemoryHint({ placement = 'view' }: { placement?: 'view' | 'world' }) {
  const hint = useMemory((s) => s.hint);
  const openMemory = useMemory((s) => s.openMemory);
  const dismiss = useMemory((s) => s.dismissHint);
  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(dismiss, 9000);
    return () => clearTimeout(t);
  }, [hint, dismiss]);
  return (
    <AnimatePresence>
      {hint && (
        <motion.div className={`memory-hint memory-hint--${placement}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
          <button className="memory-hint__go" onClick={() => openMemory(hint.memory)}>
            <img src={import.meta.env.BASE_URL + hint.memory.poster} alt="" loading="lazy" />
            <span>
              <small>{ITEM[hint.module].label}</small>
              Zobacz wspomnienie
            </span>
          </button>
          <button className="memory-hint__x" onClick={dismiss} aria-label="Nie teraz">
            ✕
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
