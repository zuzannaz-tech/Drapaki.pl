import { create } from 'zustand';
import type { CollectionId } from '../data/collection';
import { memoriesFor, type Memory } from '../data/memories';
import { onGuideEvent } from '../lib/guideEvents';
import { useStore } from './store';

// Wspomnienia: jedno otwarte naraz; podpowiedź nigdy nie odtwarza sama.
interface MemoryState {
  open: Memory | null;
  hint: { module: CollectionId; memory: Memory } | null;
  /** moduły, dla których podpowiedź już się pojawiła w tej sesji */
  hinted: Set<CollectionId>;
  openMemory(m: Memory): void;
  close(): void;
  suggest(module: CollectionId, force?: boolean): void;
  dismissHint(): void;
}

export const useMemory = create<MemoryState>((set, get) => ({
  open: null,
  hint: null,
  hinted: new Set(),
  openMemory: (m) => set({ open: m, hint: null }),
  close: () => set({ open: null }),
  suggest: (module, force = false) => {
    let s = get();
    // zmiana modułu: wspomnienie innego modułu zamyka się, zanim pojawi się nowa podpowiedź
    if (s.open && !s.open.modules.includes(module)) {
      set({ open: null });
      s = get();
    }
    if (s.open || (!force && s.hinted.has(module))) return;
    const memory = memoriesFor(module, useStore.getState().guide)[0];
    if (!memory) return;
    set({ hint: { module, memory }, hinted: new Set(s.hinted).add(module) });
  },
  dismissHint: () => set({ hint: null }),
}));

// eksploracja świata: kot przewodnik ląduje na module kolekcji → delikatna podpowiedź
onGuideEvent('catLanded', ({ elementId }) => {
  if (!elementId) return;
  const a = useStore.getState().assembly;
  const node = [...a.axis, ...a.side].find((n) => n.uid === elementId);
  if (node) useMemory.getState().suggest(node.id);
});
