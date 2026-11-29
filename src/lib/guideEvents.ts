import type { CharacterId } from '../data/types';

// Zdarzenia świata kotów — punkt podłączenia przyszłych etapów
// (np. reakcji dźwiękowych) bez ingerencji w komponenty sceny.
type Events = {
  catsRevealed: void;
  guideSelected: CharacterId;
  /** kot wylądował na punkcie; elementId = uid modułu kolekcji (jeśli dotyczy) */
  catLanded: { cat: CharacterId; perchId: string; elementId?: string };
};

type Handler<T> = (payload: T) => void;
const handlers: Partial<Record<keyof Events, Set<Handler<never>>>> = {};

export function onGuideEvent<K extends keyof Events>(name: K, fn: Handler<Events[K]>) {
  const set = (handlers[name] ??= new Set()) as unknown as Set<Handler<Events[K]>>;
  set.add(fn);
  return () => set.delete(fn);
}

export function emitGuideEvent<K extends keyof Events>(name: K, payload: Events[K]) {
  (handlers[name] as unknown as Set<Handler<Events[K]>> | undefined)?.forEach((fn) => fn(payload));
}

/** Skrót dla etapu 3: wywoływane po każdym wyborze przewodnika. */
export const onGuideSelected = (fn: Handler<CharacterId>) => onGuideEvent('guideSelected', fn);
