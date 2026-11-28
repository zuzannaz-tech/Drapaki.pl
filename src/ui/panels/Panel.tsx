import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useStore } from '../../state/store';

export function Panel({ eyebrow, title, children, foot, wide }: { eyebrow: string; title: string; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  const setPanel = useStore((s) => s.setPanel);
  return (
    <motion.aside
      className={`panel ${wide ? 'panel--wide' : ''}`}
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <div className="panel__head">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2 className="panel__title">{title}</h2>
        </div>
        <button className="btn btn--icon btn--ghost" onClick={() => setPanel(null)} aria-label="Zamknij panel" title="Zamknij (widok świata)">
          ✕
        </button>
      </div>
      <div className="panel__body">{children}</div>
      {foot && <div className="panel__foot">{foot}</div>}
    </motion.aside>
  );
}

export function Field({ label, value, children }: { label: string; value?: ReactNode; children: ReactNode }) {
  return (
    <div className="field">
      <div className="lbl">
        <span>{label}</span>
        {value !== undefined && <b>{value}</b>}
      </div>
      {children}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.v} className={o.v === value ? 'is-on' : ''} onClick={() => onChange(o.v)}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button className={`toggle ${on ? 'is-on' : ''}`} onClick={() => onChange(!on)} role="switch" aria-checked={on}>
      <span className="toggle__box" />
      {label}
    </button>
  );
}
