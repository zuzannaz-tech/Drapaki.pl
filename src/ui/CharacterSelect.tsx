import { motion } from 'framer-motion';
import { CHARACTERS } from '../data/characters';
import { REFERENCE_MEDIA } from '../data/referenceMedia';
import type { CharacterId } from '../data/types';
import { useStore } from '../state/store';
import { introCtl } from '../three/intro/IntroScene';
import { useCurtain } from './curtain';

function Media({ id }: { id: CharacterId }) {
  const items = REFERENCE_MEDIA[id];
  if (!items.length)
    return (
      <div className="media-strip">
        <div className="media-placeholder">
          <div>
            <b>Miejsce na prawdziwe zdjęcia</b>
            Dodaj fotografie / filmy do <code>public/reference/{id}/</code> i wpisz je w <code>src/data/referenceMedia.ts</code>
          </div>
        </div>
      </div>
    );
  return (
    <div className="media-strip">
      {items.map((m) =>
        m.kind === 'video' ? <video key={m.src} src={m.src} muted loop autoPlay playsInline title={m.caption} /> : <img key={m.src} src={m.src} alt={m.caption ?? CHARACTERS[id].name} loading="lazy" />,
      )}
    </div>
  );
}

export function CharacterSelect() {
  const choose = useStore((s) => s.chooseCharacter);
  const cut = useCurtain((s) => s.cut);
  const go = (id: CharacterId) => {
    introCtl.hoverCat = null;
    cut(() => choose(id), 800);
  };
  return (
    <>
      <div className="select">
        <motion.div className="select__head" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }}>
          <span className="eyebrow">Wybierz przewodnika</span>
          <h2>Z kim zwiedzasz?</h2>
          <a className="studio-link" href="#studio">Studio postaci 3D →</a>
        </motion.div>
        {(['hania', 'skaza'] as CharacterId[]).map((id, i) => {
          const c = CHARACTERS[id];
          return (
            <motion.div
              key={id}
              className="cat-card"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.15, duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
              onMouseEnter={() => (introCtl.hoverCat = id)}
              onMouseLeave={() => (introCtl.hoverCat = null)}
            >
              <span className="eyebrow" style={{ color: c.accent }}>
                {id === 'hania' ? 'Komfort · Kryjówki · Detal' : 'Przestrzeń · Wspinanie · Stabilność'}
              </span>
              <div className="cat-card__name">{c.name}</div>
              <div className="cat-card__tag">{c.tagline}</div>
              <ul>
                {c.facts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <div className="chips">
                {c.showcases.map((s) => (
                  <span className="chip" key={s}>
                    {s}
                  </span>
                ))}
              </div>
              <Media id={id} />
              {c.notes.map((n) => (
                <p className="note" key={n}>
                  {n}
                </p>
              ))}
              <p className="note">Model 3D jest tymczasowym zastępnikiem — nie odwzorowuje wiernie wyglądu {id === 'hania' ? 'Hani' : 'Skazy'}. Gotowy do podmiany na autentyczny model.</p>
              <button className="btn btn--gold" onClick={() => go(id)} style={{ width: '100%' }}>
                Explore with {c.name}
              </button>
            </motion.div>
          );
        })}
      </div>
    </>
  );
}
