import { FABRICS, METALS, ROPES, WOODS } from '../../data/materials';
import type { MaterialSelection } from '../../data/types';
import { estimate, fmtPLN } from '../../lib/pricing';
import { useStore } from '../../state/store';
import { Panel } from './Panel';

function Group<K extends keyof MaterialSelection>({ k, title, items }: { k: K; title: string; items: { id: MaterialSelection[K]; label: string; css: string }[] }) {
  const value = useStore((s) => s.config.materials[k]);
  const setMaterial = useStore((s) => s.setMaterial);
  return (
    <div className="section">
      <div className="section__t">{title}</div>
      <div className="swatches">
        {items.map((it) => (
          <button key={it.id} className={`swatch ${value === it.id ? 'is-on' : ''}`} onClick={() => setMaterial(k, it.id)}>
            <span className="swatch__chip" style={{ background: it.css }} />
            <span>{it.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function MaterialsPanel() {
  const go = useStore((s) => s.goChapter);
  const config = useStore((s) => s.config);
  const est = estimate(config);
  return (
    <Panel
      eyebrow="Rozdział 5 · Materiały"
      title="Dobór materiałów"
      foot={
        <>
          <button className="btn btn--sm btn--ghost" onClick={() => go(3)}>
            ← Elementy
          </button>
          <button className="btn btn--sm btn--gold" onClick={() => go(5)}>
            Gotowe projekty →
          </button>
        </>
      }
    >
      <p className="muted" style={{ fontSize: 12, lineHeight: 1.6, marginTop: 0 }}>
        Zmiany widać natychmiast na konstrukcji. Próbki drewna i metalu możesz też kliknąć w <b>Galerii materiałów</b> w świecie 3D.
      </p>
      <Group
        k="wood"
        title="Drewno i wybarwienie"
        items={Object.values(WOODS).map((w) => ({ id: w.id, label: w.label, css: `repeating-linear-gradient(8deg, ${w.base} 0 6px, ${w.grain} 6px 7px, ${w.base} 7px 13px)` }))}
      />
      <Group
        k="metal"
        title="Metal"
        items={Object.values(METALS).map((m) => ({ id: m.id, label: m.label, css: `linear-gradient(135deg, ${m.color}, #fff6 45%, ${m.color} 55%, #0006)` }))}
      />
      <Group k="fabric" title="Tkanina" items={Object.values(FABRICS).map((f) => ({ id: f.id, label: f.label, css: `radial-gradient(circle at 30% 30%, #fff3, transparent 60%), ${f.color}` }))} />
      <Group k="rope" title="Lina / materiał do drapania" items={Object.values(ROPES).map((r) => ({ id: r.id, label: r.label, css: `repeating-linear-gradient(-30deg, ${r.color} 0 5px, ${r.stripe} 5px 8px)` }))} />
      <div className="section">
        <div className="section__t">
          <span>Szacunek bieżącej konfiguracji</span>
          <span className="sample-flag">dane przykładowe</span>
        </div>
        <div className="price">
          {fmtPLN(est.low)} – {fmtPLN(est.high)}
        </div>
      </div>
    </Panel>
  );
}
