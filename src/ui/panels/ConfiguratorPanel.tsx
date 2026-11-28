import { useMemo, useState } from 'react';
import { MODULES, MOUNTS } from '../../data/modules';
import type { ElementType, HammockVariant, MountType, StructureElement } from '../../data/types';
import { postHeight } from '../../lib/geometry';
import { recommend } from '../../lib/recommend';
import { useStore } from '../../state/store';
import { Field, Panel, Seg, Toggle } from './Panel';
import { useValidation, ValidationView } from './ValidationView';

const ADDABLE: ElementType[] = ['platform', 'hammock', 'house', 'bed', 'bridge', 'tunnel', 'ladder', 'scratcher', 'shelf', 'arc'];

function StructureTab() {
  const config = useStore((s) => s.config);
  const profile = useStore((s) => s.profile);
  const setMount = useStore((s) => s.setMount);
  const setBase = useStore((s) => s.setBase);
  const setCeiling = useStore((s) => s.setCeiling);
  const addPost = useStore((s) => s.addPost);
  const updatePost = useStore((s) => s.updatePost);
  const removePost = useStore((s) => s.removePost);
  const rec = useMemo(() => recommend(profile), [profile]);
  const [openPost, setOpenPost] = useState<string | null>(config.posts[0]?.id ?? null);

  return (
    <>
      <div className="section">
        <div className="section__t">Typ konstrukcji</div>
        <div className="mounts">
          {(Object.keys(MOUNTS) as MountType[]).map((m) => (
            <button key={m} className={`mount ${config.mount === m ? 'is-on' : ''} ${rec.recommendedMount.includes(m) ? 'is-rec' : ''}`} onClick={() => setMount(m)}>
              <b>{MOUNTS[m].label}</b>
              <span>{MOUNTS[m].description}</span>
            </button>
          ))}
        </div>
        <p className="faint" style={{ fontSize: 10.5, marginTop: 8 }}>★ rekomendowane dla profilu kota</p>
      </div>
      <div className="section">
        <div className="section__t">Podstawa i pomieszczenie</div>
        <div className="row2">
          <Field label="Szerokość" value={`${config.base.w} cm`}>
            <input type="range" min={40} max={220} value={config.base.w} onChange={(e) => setBase({ w: +e.target.value })} />
          </Field>
          <Field label="Głębokość" value={`${config.base.d} cm`}>
            <input type="range" min={35} max={120} value={config.base.d} onChange={(e) => setBase({ d: +e.target.value })} />
          </Field>
        </div>
        <Field label="Wysokość sufitu" value={`${config.ceilingHeight} cm`}>
          <input type="range" min={200} max={380} value={config.ceilingHeight} onChange={(e) => setCeiling(+e.target.value)} />
        </Field>
      </div>
      <div className="section">
        <div className="section__t">
          <span>Słupki ({config.posts.length})</span>
          <button className="btn btn--sm" onClick={addPost}>
            + Słupek
          </button>
        </div>
        <div className="list">
          {config.posts.map((p) => (
            <div key={p.id}>
              <button className={`list-item ${openPost === p.id ? 'is-on' : ''}`} onClick={() => setOpenPost(openPost === p.id ? null : p.id)}>
                <i>│</i>
                <span className="grow">Słupek {p.id.toUpperCase()}</span>
                <small>
                  {p.toCeiling ? 'do sufitu' : `${p.height} cm`} · Ø{p.diameter}
                </small>
              </button>
              {openPost === p.id && (
                <div className="editor">
                  <div className="row2">
                    <Field label="Pozycja X" value={`${p.x} cm`}>
                      <input type="range" min={-config.base.w / 2} max={config.base.w / 2} value={p.x} onChange={(e) => updatePost(p.id, { x: +e.target.value })} />
                    </Field>
                    <Field label="Pozycja Z" value={`${p.z} cm`}>
                      <input type="range" min={-config.base.d / 2} max={config.base.d / 2} value={p.z} onChange={(e) => updatePost(p.id, { z: +e.target.value })} />
                    </Field>
                  </div>
                  {!p.toCeiling && (
                    <Field label="Wysokość" value={`${p.height} cm`}>
                      <input type="range" min={30} max={config.ceilingHeight - 10} value={p.height} onChange={(e) => updatePost(p.id, { height: +e.target.value })} />
                    </Field>
                  )}
                  <Field label="Średnica" value={`Ø${p.diameter} cm`}>
                    <input type="range" min={6} max={16} value={p.diameter} onChange={(e) => updatePost(p.id, { diameter: +e.target.value })} />
                  </Field>
                  <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 10 }}>
                    <Toggle on={p.toCeiling} label="Do sufitu" onChange={(v) => updatePost(p.id, { toCeiling: v })} />
                    <Toggle on={p.climbable} label="Sizal (wspinaczka)" onChange={(v) => updatePost(p.id, { climbable: v })} />
                  </div>
                  <button className="btn btn--sm btn--danger" onClick={() => removePost(p.id)}>
                    Usuń słupek
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function ElementEditor({ e }: { e: StructureElement }) {
  const config = useStore((s) => s.config);
  const update = useStore((s) => s.updateElement);
  const remove = useStore((s) => s.removeElement);
  const m = MODULES[e.type];
  const twoPost = m.needsTwoPosts || (e.type === 'hammock' && e.variant === 'between-posts');
  const singleAttach = !twoPost && e.type !== 'shelf';
  const params = twoPost ? m.params.filter((p) => !['x', 'z', 'w', 'rot'].includes(p.key)) : m.params;
  const postOpts = config.posts.map((p) => ({ v: p.id, l: p.id.toUpperCase() }));
  const maxY = Math.max(config.ceilingHeight - 20, ...config.posts.map((p) => postHeight(p, config)));

  const setVariant = (v: HammockVariant) => {
    if (v === 'between-posts') {
      const [a, b] = config.posts;
      update(e.id, { variant: v, postA: e.postA ?? a?.id, postB: e.postB ?? b?.id, postId: undefined });
    } else {
      const p = config.posts.find((q) => q.id === (e.postId ?? e.postA)) ?? config.posts[0];
      update(e.id, { variant: v, postId: p?.id, x: p ? p.x : e.x, z: p ? p.z + 26 : e.z });
    }
  };

  return (
    <div className="editor">
      <div className="section__t" style={{ marginBottom: 12 }}>
        <span style={{ color: 'var(--gold-hi)' }}>
          {m.icon} {m.label}
        </span>
        <span>{m.description.split('—')[0]}</span>
      </div>
      {e.type === 'hammock' && (
        <Field label="Typ hamaka">
          <Seg<HammockVariant>
            value={e.variant ?? 'between-posts'}
            onChange={setVariant}
            options={[
              { v: 'between-posts', l: 'Między słupkami' },
              { v: 'hoop', l: 'Obręcz' },
              { v: 'sling', l: 'Podwieszany' },
            ]}
          />
        </Field>
      )}
      {twoPost && config.posts.length >= 2 && (
        <div className="row2">
          <Field label="Słupek A">
            <select className="select-in" value={e.postA ?? ''} onChange={(ev) => update(e.id, { postA: ev.target.value })}>
              {postOpts.map((o) => (
                <option key={o.v} value={o.v}>
                  {o.l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Słupek B">
            <select className="select-in" value={e.postB ?? ''} onChange={(ev) => update(e.id, { postB: ev.target.value })}>
              {postOpts.map((o) => (
                <option key={o.v} value={o.v}>
                  {o.l}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
      {twoPost && config.posts.length < 2 && <p className="faint" style={{ fontSize: 11 }}>Ten element wymaga co najmniej dwóch słupków.</p>}
      {singleAttach && (
        <Field label="Mocowanie do słupka">
          <select className="select-in" value={e.postId ?? ''} onChange={(ev) => update(e.id, { postId: ev.target.value || undefined })}>
            <option value="">— brak (stoi na podstawie / podłodze)</option>
            {postOpts.map((o) => (
              <option key={o.v} value={o.v}>
                Słupek {o.l}
              </option>
            ))}
          </select>
        </Field>
      )}
      {params.map((p) => {
        const max = p.key === 'y' ? maxY : p.key === 'x' && e.type !== 'shelf' ? Math.max(p.max, config.base.w / 2 + 40) : p.max;
        return (
          <Field key={p.key} label={p.label} value={`${e[p.key]}${p.unit === '°' ? '°' : ' ' + p.unit}`}>
            <input type="range" min={p.key === 'x' && e.type !== 'shelf' ? -max : p.min} max={max} step={p.step} value={e[p.key]} onChange={(ev) => update(e.id, { [p.key]: +ev.target.value })} />
          </Field>
        );
      })}
      <button className="btn btn--sm btn--danger" onClick={() => remove(e.id)}>
        Usuń element
      </button>
    </div>
  );
}

function ElementsTab() {
  const config = useStore((s) => s.config);
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const add = useStore((s) => s.addElement);
  const say = useStore((s) => s.say);
  const character = useStore((s) => s.character);
  const v = useValidation();
  const sel = config.elements.find((e) => e.id === selectedId);
  const sev = (id: string) => (v.issues.some((i) => i.elementId === id && i.severity === 'error') ? 'var(--err)' : v.issues.some((i) => i.elementId === id && i.severity === 'warning') ? 'var(--warn)' : 'var(--ok)');

  const onAdd = (t: ElementType) => {
    add(t);
    const persona = MODULES[t].persona;
    if (character === 'hania' && t === 'hammock') say('Hamak. Dobra decyzja. Widzę, że się uczysz.');
    else if (character === 'skaza' && (t === 'platform' || t === 'bed' || t === 'bridge')) say(t === 'bridge' ? 'Mostek! Do Hani! Szybko!' : 'Większe! Dla przyszłego mnie!');
    else if (persona && persona !== 'both' && persona !== character) say(character === 'hania' ? 'To raczej dla Skazy. Niech mu będzie.' : 'To dla Hani. Ona to lubi. Ja też, trochę.');
  };

  return (
    <>
      <div className="section">
        <div className="section__t">Dodaj moduł</div>
        <div className="add-grid">
          {ADDABLE.map((t) => (
            <button key={t} className="add-tile" onClick={() => onAdd(t)} title={MODULES[t].description}>
              <i>{MODULES[t].icon}</i>
              {MODULES[t].label}
            </button>
          ))}
        </div>
      </div>
      <div className="section">
        <div className="section__t">
          <span>Elementy ({config.elements.length})</span>
          <span>klik w 3D = zaznacz</span>
        </div>
        <div className="list">
          {config.elements.map((e) => (
            <div key={e.id}>
              <button className={`list-item ${selectedId === e.id ? 'is-on' : ''}`} onClick={() => select(selectedId === e.id ? null : e.id)}>
                <i>{MODULES[e.type].icon}</i>
                <span className="grow">
                  {MODULES[e.type].label}
                  {e.type === 'hammock' && <small> · {e.variant === 'hoop' ? 'obręcz' : e.variant === 'sling' ? 'podwieszany' : 'między słupkami'}</small>}
                </span>
                <small>{e.y} cm</small>
                <span className="dot" style={{ background: sev(e.id) }} />
              </button>
              {sel?.id === e.id && <ElementEditor e={sel} />}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export function ConfiguratorPanel() {
  const [tab, setTab] = useState<'structure' | 'elements'>('elements');
  const go = useStore((s) => s.goChapter);
  const reset = useStore((s) => s.resetReference);
  const config = useStore((s) => s.config);
  return (
    <Panel
      eyebrow="Rozdział 4 · Elementy"
      title={config.name}
      foot={
        <>
          <button className="btn btn--sm btn--ghost" onClick={reset} title="Przywróć model referencyjny 50×100 cm">
            ↺ Model referencyjny
          </button>
          <button className="btn btn--sm btn--gold" onClick={() => go(4)}>
            Materiały →
          </button>
        </>
      }
    >
      <div className="tabs">
        <button className={`tab ${tab === 'structure' ? 'is-active' : ''}`} onClick={() => setTab('structure')}>
          Konstrukcja
        </button>
        <button className={`tab ${tab === 'elements' ? 'is-active' : ''}`} onClick={() => setTab('elements')}>
          Elementy
        </button>
      </div>
      {tab === 'structure' ? <StructureTab /> : <ElementsTab />}
      <ValidationView compact />
    </Panel>
  );
}
