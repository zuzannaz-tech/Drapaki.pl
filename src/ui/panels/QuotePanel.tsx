import { useMemo, useState } from 'react';
import { FABRICS, METALS, ROPES, WOODS } from '../../data/materials';
import { MODULES, MOUNTS } from '../../data/modules';
import { postHeight } from '../../lib/geometry';
import { estimate, fmtPLN } from '../../lib/pricing';
import { quoteBackendConfigured, submitQuote } from '../../lib/quote';
import { useStore } from '../../state/store';
import { Field, Panel } from './Panel';
import { useValidation, ValidationView } from './ValidationView';

export function QuotePanel() {
  const config = useStore((s) => s.config);
  const profile = useStore((s) => s.profile);
  const go = useStore((s) => s.goChapter);
  const say = useStore((s) => s.say);
  const character = useStore((s) => s.character);
  const v = useValidation();
  const est = useMemo(() => estimate(config), [config]);
  const [contact, setContact] = useState({ name: '', email: '', city: '', notes: '' });
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const h = Math.max(v.maxHeight, ...config.posts.map((p) => postHeight(p, config)));
  const emailOk = /.+@.+\..+/.test(contact.email);

  const summary = [
    `${config.name}`,
    `Typ: ${MOUNTS[config.mount].label}`,
    `Wymiary: ${config.base.w} × ${config.base.d} × ${h} cm (sufit ${config.ceilingHeight} cm)`,
    `Materiały: ${WOODS[config.materials.wood].label}, ${METALS[config.materials.metal].label}, ${FABRICS[config.materials.fabric].label}, ${ROPES[config.materials.rope].label}`,
    `Słupki: ${config.posts.length}; moduły: ${config.elements.map((e) => MODULES[e.type].label).join(', ')}`,
    `Szacunek (dane przykładowe): ${fmtPLN(est.low)} – ${fmtPLN(est.high)}`,
    `Walidacja: ${v.errors} błędów, ${v.warnings} uwag`,
    `Kot: ${profile.name || '—'}, ${profile.weightKg} kg (docelowo ${profile.targetWeightKg} kg), ${profile.catCount} kot(y)`,
  ].join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setStatus('Podsumowanie skopiowane do schowka.');
    } catch {
      setStatus('Nie udało się skopiować — przeglądarka zablokowała schowek.');
    }
  };

  const send = async () => {
    setBusy(true);
    try {
      const r = await submitQuote({ contact, profile, config, assembly: useStore.getState().assembly, estimate: est, validation: { errors: v.errors, warnings: v.warnings, issues: v.issues }, createdAt: new Date().toISOString(), version: 1 });
      setStatus(r === 'sent' ? 'Zapytanie wysłane do pracowni.' : 'Backend zapytań nie jest jeszcze podłączony — specyfikacja projektu została zapisana jako plik JSON.');
      say(character === 'hania' ? 'Wysłane. Karton będzie mój. Ustalone.' : 'WYSŁANE! Czy to już? Już przyszło? Nie? A teraz?');
    } catch (e) {
      setStatus(`Błąd wysyłki: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      eyebrow="Rozdział 7 · Wycena"
      title="Projekt do wyceny"
      foot={
        <>
          <button className="btn btn--sm btn--ghost" onClick={() => go(5)}>
            ← Projekty
          </button>
          <button className="btn btn--sm" onClick={copy}>
            Kopiuj podsumowanie
          </button>
        </>
      }
    >
      <div className="section">
        <div className="section__t">{config.name}</div>
        <dl className="kv" style={{ fontSize: 12 }}>
          <dt>Typ</dt>
          <dd>{MOUNTS[config.mount].label}</dd>
          <dt>Wymiary</dt>
          <dd>
            {config.base.w} × {config.base.d} × {h} cm
          </dd>
          <dt>Drewno</dt>
          <dd>{WOODS[config.materials.wood].label}</dd>
          <dt>Metal</dt>
          <dd>{METALS[config.materials.metal].label}</dd>
          <dt>Tkanina</dt>
          <dd>{FABRICS[config.materials.fabric].label}</dd>
          <dt>Lina</dt>
          <dd>{ROPES[config.materials.rope].label}</dd>
        </dl>
      </div>
      <div className="section">
        <div className="section__t">
          <span>Kosztorys szacunkowy</span>
          <span className="sample-flag">dane przykładowe</span>
        </div>
        <table className="lines">
          <tbody>
            {est.lines.map((l) => (
              <tr key={l.label}>
                <td>
                  {l.label}
                  {l.qty > 1 ? ` ×${l.qty}` : ''}
                </td>
                <td>{fmtPLN(l.amount)}</td>
              </tr>
            ))}
            <tr>
              <td style={{ color: 'var(--ink)' }}>Zakres</td>
              <td className="price" style={{ fontSize: 20 }}>
                {fmtPLN(est.low)} – {fmtPLN(est.high)}
              </td>
            </tr>
          </tbody>
        </table>
        <p className="faint" style={{ fontSize: 10.5, lineHeight: 1.5 }}>Ceny są placeholderem do zastąpienia cennikiem pracowni. Ostateczna wycena po weryfikacji konstrukcyjnej i pomiarze pomieszczenia.</p>
      </div>
      <div className="section">
        <div className="section__t">Dane kontaktowe</div>
        <div className="row2">
          <Field label="Imię i nazwisko">
            <input className="input" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} />
          </Field>
          <Field label="Miasto">
            <input className="input" value={contact.city} onChange={(e) => setContact({ ...contact, city: e.target.value })} />
          </Field>
        </div>
        <Field label="E-mail">
          <input className="input" type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} />
        </Field>
        <Field label="Uwagi (wymiary pomieszczenia, rodzaj ściany/stropu…)">
          <textarea className="input" rows={3} value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} />
        </Field>
        {v.errors > 0 && <p style={{ color: 'var(--err)', fontSize: 11.5 }}>Projekt ma {v.errors} błąd(y) walidacji — pracownia zaproponuje korektę przed wyceną.</p>}
        <button className="btn btn--gold" style={{ width: '100%' }} onClick={send} disabled={busy || !contact.name || !emailOk}>
          {quoteBackendConfigured() ? 'Wyślij zapytanie' : 'Zapisz zapytanie (JSON)'}
        </button>
        {!quoteBackendConfigured() && <p className="faint" style={{ fontSize: 10.5, marginTop: 8 }}>Integracja: ustaw VITE_QUOTE_ENDPOINT, aby wysyłać zapytania bezpośrednio do pracowni (src/lib/quote.ts).</p>}
        {status && <p style={{ fontSize: 12, color: 'var(--gold-hi)' }}>{status}</p>}
      </div>
      <ValidationView />
    </Panel>
  );
}
