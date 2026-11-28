import { useMemo } from 'react';
import { MOUNTS } from '../../data/modules';
import type { ActivityLevel, Preference } from '../../data/types';
import { HANIA_PROFILE, recommend, SKAZA_PROFILE } from '../../lib/recommend';
import { useStore } from '../../state/store';
import { Field, Panel, Seg } from './Panel';

const PREF: { v: Preference; l: string }[] = [
  { v: 'low', l: 'Niska' },
  { v: 'medium', l: 'Średnia' },
  { v: 'high', l: 'Wysoka' },
];

export function ProfilePanel() {
  const p = useStore((s) => s.profile);
  const set = useStore((s) => s.setProfile);
  const go = useStore((s) => s.goChapter);
  const say = useStore((s) => s.say);
  const character = useStore((s) => s.character);
  const rec = useMemo(() => recommend(p), [p]);

  const loadPreset = (who: 'hania' | 'skaza') => {
    set(who === 'hania' ? HANIA_PROFILE : SKAZA_PROFILE);
    if (character === 'hania') say(who === 'hania' ? 'Mój profil. Proszę nie zmieniać wagi. Dziękuję.' : 'Skaza? Uważaj na wagę docelową. On rośnie. Ciągle.');
    else say(who === 'skaza' ? 'TO JA! Wpisz, że jestem szybki!' : 'Hania! Ona jest malutka, ale rządzi wszystkim.');
  };

  return (
    <Panel
      eyebrow="Rozdział 2 · Potrzeby"
      title="Poznajmy twojego kota"
      foot={
        <>
          <button className="btn btn--sm btn--ghost" onClick={() => go(0)}>
            ← Wstecz
          </button>
          <button className="btn btn--sm btn--gold" onClick={() => go(2)}>
            Dalej: przestrzeń →
          </button>
        </>
      }
    >
      <div className="section">
        <div className="section__t">Szybki start</div>
        <div className="row2">
          <button className="btn btn--sm" onClick={() => loadPreset('hania')}>
            Profil Hani
          </button>
          <button className="btn btn--sm" onClick={() => loadPreset('skaza')}>
            Profil Skazy
          </button>
        </div>
      </div>

      <div className="section">
        <div className="row2">
          <Field label="Imię">
            <input className="input" value={p.name} placeholder="np. Mruczek" onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Rasa">
            <input className="input" value={p.breed} onChange={(e) => set({ breed: e.target.value })} />
          </Field>
        </div>
        <Field label="Aktualna waga" value={`${p.weightKg.toFixed(1)} kg`}>
          <input type="range" min={0.8} max={12} step={0.1} value={p.weightKg} onChange={(e) => set({ weightKg: +e.target.value })} />
        </Field>
        <Field label="Przewidywana waga docelowa" value={`${p.targetWeightKg.toFixed(1)} kg`}>
          <input type="range" min={1} max={14} step={0.1} value={p.targetWeightKg} onChange={(e) => set({ targetWeightKg: +e.target.value })} />
        </Field>
        <div className="row2">
          <Field label="Wiek" value={p.ageMonths < 24 ? `${p.ageMonths} mies.` : `${Math.floor(p.ageMonths / 12)} lat`}>
            <input type="range" min={2} max={216} step={1} value={p.ageMonths} onChange={(e) => set({ ageMonths: +e.target.value })} />
          </Field>
          <Field label="Liczba kotów" value={p.catCount}>
            <input type="range" min={1} max={5} step={1} value={p.catCount} onChange={(e) => set({ catCount: +e.target.value })} />
          </Field>
        </div>
        <Field label="Poziom aktywności">
          <Seg<ActivityLevel>
            value={p.activity}
            onChange={(v) => set({ activity: v })}
            options={[
              { v: 'calm', l: 'Spokojny' },
              { v: 'moderate', l: 'Umiarkowany' },
              { v: 'high', l: 'Wysoki' },
              { v: 'extreme', l: 'Labrador' },
            ]}
          />
        </Field>
        <Field label="Lubi wysokość">
          <Seg value={p.heightPref} options={PREF} onChange={(v) => set({ heightPref: v })} />
        </Field>
        <Field label="Potrzeba kryjówek">
          <Seg value={p.hidingPref} options={PREF} onChange={(v) => set({ hidingPref: v })} />
        </Field>
        <Field label="Miłość do hamaków">
          <Seg value={p.hammockPref} options={PREF} onChange={(v) => set({ hammockPref: v })} />
        </Field>
        <Field label="Sposób korzystania z przestrzeni">
          <Seg
            value={p.spaceUse}
            onChange={(v) => set({ spaceUse: v })}
            options={[
              { v: 'climber', l: 'Wspinacz' },
              { v: 'lounger', l: 'Leniuch' },
              { v: 'explorer', l: 'Odkrywca' },
              { v: 'hider', l: 'Chowacz' },
            ]}
          />
        </Field>
      </div>

      <div className="section">
        <div className="section__t">Rekomendacje konstrukcyjne (na żywo)</div>
        <div className="rec">
          <div>
            <small>Waga projektowa</small>
            <b>{rec.designWeightKg} kg</b>
          </div>
          <div>
            <small>Min. platforma</small>
            <b>
              {rec.minPlatformW}×{rec.minPlatformD}
            </b>
          </div>
          <div>
            <small>Słupek min.</small>
            <b>Ø{rec.minPostDiameter} cm</b>
          </div>
          <div>
            <small>Max przewyższenie</small>
            <b>{rec.maxStepHeight} cm</b>
          </div>
          <div>
            <small>Legowisko min.</small>
            <b>Ø{rec.minBedDiameter} cm</b>
          </div>
          <div>
            <small>Mocowanie</small>
            <b style={{ fontSize: 14 }}>{rec.recommendedMount.map((m) => MOUNTS[m].label).join(' / ')}</b>
          </div>
        </div>
        <ul className="notes">
          {rec.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
          <li>Rekomendacje to heurystyki projektowe — nie stanowią obliczeń wytrzymałościowych.</li>
        </ul>
      </div>
    </Panel>
  );
}
