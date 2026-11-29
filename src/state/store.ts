import { create } from 'zustand';
import { CHARACTERS, pick } from '../data/characters';
import { MODULES } from '../data/modules';
import { cloneConfig, REFERENCE_MODEL } from '../data/referenceModel';
import type { CatProfile, CharacterId, ElementType, MaterialSelection, MountType, Post, StructureConfig, StructureElement } from '../data/types';
import { generateProposals, uid, type Proposal } from '../lib/generator';
import { postHeight } from '../lib/geometry';
import { DEFAULT_PROFILE } from '../lib/recommend';
import { emitGuideEvent } from '../lib/guideEvents';

export type Stage = 'intro' | 'select' | 'world';
export type Panel = null | 'profile' | 'configure' | 'materials' | 'proposals' | 'quote';

export const CHAPTERS: { id: number; title: string; short: string; panel: Panel }[] = [
  { id: 0, title: 'Poznajemy kota', short: 'Kot', panel: null },
  { id: 1, title: 'Potrzeby', short: 'Potrzeby', panel: 'profile' },
  { id: 2, title: 'Przestrzeń i konstrukcja', short: 'Przestrzeń', panel: null },
  { id: 3, title: 'Elementy', short: 'Elementy', panel: 'configure' },
  { id: 4, title: 'Materiały', short: 'Materiały', panel: 'materials' },
  { id: 5, title: 'Gotowe projekty', short: 'Projekty', panel: 'proposals' },
  { id: 6, title: 'Wycena', short: 'Wycena', panel: 'quote' },
];

export interface Dialog {
  id: number;
  who: CharacterId | 'system';
  text: string;
}

export type Quality = 'high' | 'low';

const LS_KEY = 'drapaki.studio.v1';
function load(): { profile?: CatProfile; config?: StructureConfig } {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
function save(profile: CatProfile, config: StructureConfig) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ profile, config }));
  } catch {
    /* storage unavailable — ignore */
  }
}

const detectQuality = (): Quality => {
  if (typeof window === 'undefined') return 'high';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const small = window.innerWidth < 820;
  return coarse || small ? 'low' : 'high';
};

interface State {
  stage: Stage;
  character: CharacterId | null;
  chapter: number;
  panel: Panel;
  quality: Quality;
  profile: CatProfile;
  config: StructureConfig;
  selectedId: string | null;
  dialog: Dialog | null;
  proposals: Proposal[];
  chosenProposal: string | null;
  /** increments to request an automatic tour by the cat */
  tourToken: number;
  /** POI the cat/camera should focus */
  focus: string | null;
  helpOpen: boolean;
  introRevealed: boolean;
  /** aktywny przewodnik wybrany na podestach (stabilna tożsamość w całej aplikacji) */
  guide: CharacterId | null;
  setGuide(id: CharacterId): void;
  setIntroRevealed(v: boolean): void;

  setStage(s: Stage): void;
  chooseCharacter(c: CharacterId): void;
  goChapter(n: number): void;
  setPanel(p: Panel): void;
  setQuality(q: Quality): void;
  say(text: string, who?: Dialog['who']): void;
  sayLine(kind: keyof (typeof CHARACTERS)['hania']['lines']): void;
  clearDialog(): void;
  startTour(): void;
  setFocus(id: string | null): void;
  setHelp(v: boolean): void;

  setProfile(p: Partial<CatProfile>): void;
  setMount(m: MountType): void;
  setBase(b: Partial<StructureConfig['base']>): void;
  setCeiling(h: number): void;
  addPost(): void;
  updatePost(id: string, p: Partial<Post>): void;
  removePost(id: string): void;
  addElement(t: ElementType): void;
  updateElement(id: string, p: Partial<StructureElement>): void;
  removeElement(id: string): void;
  select(id: string | null): void;
  setMaterial<K extends keyof MaterialSelection>(k: K, v: MaterialSelection[K]): void;
  loadConfig(c: StructureConfig): void;
  resetReference(): void;
  generate(): void;
  chooseProposal(id: string): void;
}

const persisted = load();
let dialogId = 0;

export const useStore = create<State>((set, get) => {
  const mutate = (fn: (c: StructureConfig) => void) => {
    const c = cloneConfig(get().config);
    fn(c);
    set({ config: c });
    save(get().profile, c);
  };

  return {
    stage: 'intro',
    character: null,
    chapter: 0,
    panel: null,
    quality: detectQuality(),
    profile: persisted.profile ?? DEFAULT_PROFILE,
    config: persisted.config ?? cloneConfig(REFERENCE_MODEL),
    selectedId: null,
    dialog: null,
    proposals: [],
    chosenProposal: null,
    tourToken: 0,
    focus: null,
    helpOpen: false,
    introRevealed: false,
    guide: null,
    setGuide: (guide) => {
      set({ guide });
      emitGuideEvent('guideSelected', guide);
    },
    setIntroRevealed: (introRevealed) => set({ introRevealed }),

    setStage: (stage) => set({ stage }),
    chooseCharacter: (character) => {
      set({ character, stage: 'world', chapter: 0, panel: null, helpOpen: true });
      setTimeout(() => get().sayLine('greet'), 900);
    },
    goChapter: (n) => {
      const ch = CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, n))];
      set({ chapter: ch.id, panel: ch.panel, focus: null });
      const s = get();
      if (ch.id === 2) s.startTour();
      if (ch.id === 5 && s.proposals.length === 0) s.generate();
      const kinds = ['greet', 'idle', 'tour', 'configure', 'materials', 'proposals', 'quote'] as const;
      if (ch.id !== 2) s.sayLine(kinds[ch.id]);
    },
    setPanel: (panel) => set({ panel }),
    setQuality: (quality) => set({ quality }),
    say: (text, who) => set({ dialog: { id: ++dialogId, who: who ?? get().character ?? 'system', text } }),
    sayLine: (kind) => {
      const c = get().character;
      if (!c) return;
      get().say(pick(CHARACTERS[c].lines[kind]), c);
    },
    clearDialog: () => set({ dialog: null }),
    startTour: () => set((s) => ({ tourToken: s.tourToken + 1 })),
    setFocus: (focus) => set({ focus }),
    setHelp: (helpOpen) => set({ helpOpen }),

    setProfile: (p) => {
      const profile = { ...get().profile, ...p };
      set({ profile, proposals: [] });
      save(profile, get().config);
    },
    setMount: (m) => mutate((c) => (c.mount = m)),
    setBase: (b) => mutate((c) => (c.base = { ...c.base, ...b })),
    setCeiling: (h) => mutate((c) => (c.ceilingHeight = h)),
    addPost: () =>
      mutate((c) => {
        const id = `p${c.posts.length + 1}${uid('').slice(-2)}`;
        const hw = c.base.w / 2 - 6;
        const candidates = [-hw, hw, 0, -hw / 2, hw / 2];
        const x = candidates.find((cx) => !c.posts.some((p) => Math.abs(p.x - cx) < 14 && Math.abs(p.z) < 14)) ?? 0;
        c.posts.push({ id, x: Math.round(x), z: 0, height: 120, toCeiling: false, climbable: true, diameter: 9 });
      }),
    updatePost: (id, p) => mutate((c) => (c.posts = c.posts.map((q) => (q.id === id ? { ...q, ...p } : q)))),
    removePost: (id) =>
      mutate((c) => {
        c.posts = c.posts.filter((p) => p.id !== id);
        c.elements = c.elements.filter((e) => e.postA !== id && e.postB !== id).map((e) => (e.postId === id ? { ...e, postId: undefined } : e));
      }),
    addElement: (t) => {
      const id = uid(t.slice(0, 2));
      mutate((c) => {
        const m = MODULES[t];
        const e: StructureElement = { id, type: t, x: 0, z: 0, rot: 0, ...m.defaults };
        const posts = [...c.posts].sort((a, b) => postHeight(b, c) - postHeight(a, c));
        const used = c.elements.filter((x) => x.postId).map((x) => x.y);
        const nextY = (start: number, limit: number) => {
          let y = start;
          while (used.some((u) => Math.abs(u - y) < 30) && y < limit - 20) y += 30;
          return Math.min(y, limit - 10);
        };
        if (m.needsTwoPosts || t === 'hammock') {
          if (c.posts.length >= 2) {
            const pairs: [Post, Post][] = [];
            for (let i = 0; i < c.posts.length; i++) for (let j = i + 1; j < c.posts.length; j++) pairs.push([c.posts[i], c.posts[j]]);
            pairs.sort((a, b) => Math.hypot(a[0].x - a[1].x, a[0].z - a[1].z) - Math.hypot(b[0].x - b[1].x, b[0].z - b[1].z));
            const free = pairs.find(([a, b]) => !c.elements.some((x) => x.type === t && ((x.postA === a.id && x.postB === b.id) || (x.postA === b.id && x.postB === a.id)))) ?? pairs[0];
            e.postA = free[0].id;
            e.postB = free[1].id;
            if (t === 'hammock') e.variant = 'between-posts';
            const lim = Math.min(postHeight(free[0], c), postHeight(free[1], c));
            e.y = Math.min(m.defaults.y, lim - 15);
          } else if (t === 'hammock' && posts[0]) {
            e.variant = 'hoop';
            e.postId = posts[0].id;
            e.x = posts[0].x;
            e.z = posts[0].z + 26;
            e.y = nextY(70, postHeight(posts[0], c));
          }
        } else if (t === 'shelf') {
          e.x = Math.round((Math.random() - 0.5) * 120);
        } else if (m.defaults.y > 10 && posts[0]) {
          const p = posts[Math.floor(Math.random() * Math.min(2, posts.length))];
          e.postId = p.id;
          const side = Math.random() > 0.5 ? 1 : -1;
          e.x = p.x + (t === 'platform' ? 0 : side * 10);
          e.z = p.z + side * 22;
          e.y = nextY(m.defaults.y, postHeight(p, c));
        } else {
          e.y = c.base.thickness;
          e.x = Math.round((Math.random() - 0.5) * (c.base.w - e.w) * 0.8);
        }
        c.elements.push(e);
      });
      set({ selectedId: id });
    },
    updateElement: (id, p) => mutate((c) => (c.elements = c.elements.map((e) => (e.id === id ? { ...e, ...p } : e)))),
    removeElement: (id) => {
      mutate((c) => (c.elements = c.elements.filter((e) => e.id !== id)));
      if (get().selectedId === id) set({ selectedId: null });
    },
    select: (selectedId) => set({ selectedId, focus: selectedId ? 'structure' : get().focus }),
    setMaterial: (k, v) => mutate((c) => (c.materials = { ...c.materials, [k]: v })),
    loadConfig: (cfg) => {
      set({ config: cloneConfig(cfg), selectedId: null });
      save(get().profile, get().config);
    },
    resetReference: () => get().loadConfig(REFERENCE_MODEL),
    generate: () => set({ proposals: generateProposals(get().profile, undefined, get().config.ceilingHeight) }),
    chooseProposal: (id) => {
      const p = get().proposals.find((x) => x.id === id);
      if (!p) return;
      set({ chosenProposal: id });
      get().loadConfig(p.config);
    },
  };
});
