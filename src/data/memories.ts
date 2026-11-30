import type { CollectionId } from './collection';

// ─────────────────────────────────────────────────────────────
//  WSPOMNIENIA — centralny manifest filmów archiwalnych
//
//  • Pliki leżą w public/memories/ pod ORYGINALNYMI nazwami (bez zmian
//    w treści); intro (public/intro/) jest osobne i tu nie występuje.
//  • Kot przypisany tylko wtedy, gdy rozpoznanie jest jednoznaczne
//    (Hania: szylkretowa, ciemna z rudymi plamami; Skaza: bura pręgowana).
//    Wątpliwe przypadki mają status 'review' i NIE są pokazywane w świecie.
//  • Opisy mówią wyłącznie o tym, co widać w kadrze.
//  • Nazwy 'generation_*' wskazują na materiał generowany (AI) — stąd
//    flaga aiGenerated i dyskretna etykieta w odtwarzaczu.
//  • Kolory z konfiguratora NIE wpływają na film — to zapis archiwalny.
// ─────────────────────────────────────────────────────────────

export type MemoryCat = 'hania' | 'skaza';
/** verified = w katalogu i świecie · variant = wspomnienie wariantu montażu bez modelu 3D (poza katalogiem)
 *  inspiration = archiwum inspiracji, potencjalny przyszły produkt · review = czeka na decyzję */
export type MemoryStatus = 'verified' | 'variant' | 'inspiration' | 'review';

export interface Memory {
  id: string;
  file: string;
  poster: string;
  cats: MemoryCat[];
  modules: CollectionId[];
  duration: number;
  aspect: '16:9' | '4:3' | '3:4' | '1:1';
  /** co widać w kadrze — bez dopowiadania */
  action: string;
  status: MemoryStatus;
  kind: 'memory' | 'product';
  /** 'unknown' = nazwa pliku nie wskazuje źródła; etykieta tylko przy true */
  aiGenerated: boolean | 'unknown';
  reviewNote?: string;
  /** wariant montażu spoza katalogu (np. NEST_SLING_SUSPENDED) — miejsce na przyszły model */
  variant?: { id: string; baseModule: CollectionId };
}

const m = (file: string, o: Omit<Memory, 'id' | 'file' | 'poster'>): Memory => ({
  id: file.replace(/\.mp4$/, ''),
  file: `memories/${file}`,
  poster: `memories/posters/${file.replace(/\.mp4$/, '.webp')}`,
  ...o,
});

const D = 4.04;

export const MEMORIES: Memory[] = [
  // ── Hania ──
  m('Projekt-bez-tytu-u-20261129-140659.mp4', { cats: ['hania'], modules: ['NEST_SLING'], duration: 4.07, aspect: '16:9', action: 'Hania wchodzi do hamaka i układa się na kremowym obiciu.', status: 'verified', kind: 'memory', aiGenerated: 'unknown' }),
  m('Projekt-bez-tytu-u-20261129-140612.mp4', { cats: ['hania'], modules: ['NEST_SLING'], duration: 4.07, aspect: '16:9', action: 'Hania przechodzi przez hamak i kładzie się w nim na boku.', status: 'verified', kind: 'memory', aiGenerated: 'unknown' }),
  m('generation_b49bnnbs0Iq74wEsEOiT.mp4', { cats: ['hania'], modules: ['NEST_SLING'], duration: D, aspect: '3:4', action: 'Hania wskakuje do hamaka przy ścianie i zwija się w nim.', status: 'verified', kind: 'memory', aiGenerated: true }),
  m('generation_hsZYB8VysidymNLlqRaL.mp4', { cats: ['hania'], modules: ['NEST_BASKET'], duration: D, aspect: '4:3', action: 'Hania wchodzi do kosza i zwija się w kłębek.', status: 'verified', kind: 'memory', aiGenerated: true }),
  m('generation_SW64nXbb3avHeJIBJ9j6.mp4', { cats: ['hania'], modules: ['CLOUD_REST'], duration: D, aspect: '16:9', action: 'Hania wchodzi na legowisko, obraca się i kładzie.', status: 'verified', kind: 'memory', aiGenerated: true }),
  // ── Skaza ──
  m('generation_JGswSbYSfOacuV1q8SF7.mp4', { cats: ['skaza'], modules: ['NEST_BASKET'], duration: D, aspect: '4:3', action: 'Skaza wchodzi do kosza przy oknie i wyciąga się na całą długość.', status: 'verified', kind: 'memory', aiGenerated: true }),
  m('generation_rmEnNsqeH6VWvYK3O9T8.mp4', { cats: ['skaza'], modules: ['CLOUD_REST'], duration: D, aspect: '16:9', action: 'Skaza podchodzi do legowiska, wchodzi i kładzie się na poduszce.', status: 'verified', kind: 'memory', aiGenerated: true }),
  m('generation_c9xzuEMRJSOMb96aiSwQ.mp4', { cats: ['skaza'], modules: ['CLOUD_REST'], duration: D, aspect: '16:9', action: 'Skaza obwąchuje legowisko, wchodzi i układa się w nim.', status: 'verified', kind: 'memory', aiGenerated: true }),
  m('generation_8jmOXNv6k5cIlQkTgVlN.mp4', { cats: ['skaza'], modules: ['NEST_SLING'], duration: D, aspect: '16:9', action: 'Skaza wchodzi do hamaka i kładzie się, patrząc w obiektyw.', status: 'verified', kind: 'memory', aiGenerated: true }),
  m('generation_o4618JZkiiwburKibRT3.mp4', { cats: ['skaza'], modules: ['NEST_SLING'], duration: D, aspect: '16:9', action: 'Skaza wspina się do hamaka i układa się na obiciu.', status: 'verified', kind: 'memory', aiGenerated: true }),
  // ── obie ──
  m('generation_ZBOCTduHUTD2EyOaNAI6.mp4', { cats: ['skaza', 'hania'], modules: ['NEST_SLING'], duration: D, aspect: '3:4', action: 'Skaza wskakuje do hamaka, Hania sięga łapą od dołu.', status: 'verified', kind: 'memory', aiGenerated: true }),
  m('generation_Crvk9r2ygR9K525fZy2C.mp4', { cats: ['hania', 'skaza'], modules: ['HIDEOUT'], duration: D, aspect: '3:4', action: 'Hania wchodzi do ażurowej kryjówki, Skaza przygląda się obok.', status: 'verified', kind: 'memory', aiGenerated: true }),
  m('generation_LA2E93UTi2tvFYUqfuS0.mp4', { cats: ['skaza', 'hania'], modules: ['NEST_BASKET'], duration: D, aspect: '4:3', action: 'Skaza leży w koszu, Hania dołącza i kładzie się obok.', status: 'verified', kind: 'memory', aiGenerated: true }),
  m('generation_86QgYlpE1q0Qp3fu0yFQ.mp4', { cats: ['hania', 'skaza'], modules: ['CLOUD_REST'], duration: D, aspect: '3:4', action: 'Oba koty leżą razem na legowisku w słońcu.', status: 'verified', kind: 'memory', aiGenerated: true }),
  // ── film produktowy (bez kota) ──
  m('generation_VpqnJSMHmGYfe7QPaGUF.mp4', { cats: [], modules: ['MODULAR_POST', 'UNIVERSAL_CONNECTOR', 'BASE'], duration: D, aspect: '1:1', action: 'Słupek, łącznik i podstawa składają się w jedną oś.', status: 'verified', kind: 'product', aiGenerated: true }),
  // ── poza katalogiem (decyzje 4.1): wariant montażu i archiwum inspiracji — nie pokazywane ──
  m('generation_BxHp22AlqJICxm0u8Znj.mp4', { cats: ['hania'], modules: [], variant: { id: 'NEST_SLING_SUSPENDED', baseModule: 'NEST_SLING' }, duration: D, aspect: '3:4', action: 'Hania wskakuje do hamaka zawieszonego na linach i układa się w nim.', status: 'variant', kind: 'memory', aiGenerated: true, reviewNote: 'Decyzja 4.1: wspomnienie Hani, wariant montażu NEST_SLING SUSPENDED (podwieszenie na linach). Nie jest dokładnym odpowiednikiem NEST_SLING (ramię) — bez modelu 3D i bez miejsca w katalogu.' }),
  m('generation_R6CMTdlCoE2uD56JruUt.mp4', { cats: [], modules: [], duration: D, aspect: '3:4', action: 'Kot wchodzi do drewnianego domku z łukowym otworem.', status: 'inspiration', kind: 'memory', aiGenerated: true, reviewNote: 'Decyzja 4.1: archiwum inspiracji — potencjalny przyszły produkt (pełny drewniany domek z łukiem). Poza katalogiem i poza wspomnieniami HIDEOUT. Kot nieprzypisany do czasu potwierdzenia tożsamości.' }),
];

/** Projekt-bez-tytu-u-*: eksport z edytora (cicha ścieżka audio, 97 kl. / 24 kl/s jak pliki generation_*) — pochodzenie niepotwierdzone, bez etykiety AI.
 *  pominięte: duplikat generation_Crvk9r2ygR9K525fZy2C_1.mp4 (identyczna suma kontrolna), 5 klipów intro, nagranie ekranu */
export const MEMORY_EXCLUDED = ['generation_Crvk9r2ygR9K525fZy2C_1.mp4 (duplikat)', 'intro ×5 (public/intro, osobno)', 'nagranie ekranu (nie jest wspomnieniem)'];

export const SHOWN = MEMORIES.filter((x) => x.status === 'verified');
/** wspomnienia wariantów montażu (przyszłe rozszerzenie kolekcji) i archiwum inspiracji */
export const VARIANT_MEMORIES = MEMORIES.filter((x) => x.status === 'variant');
export const INSPIRATIONS = MEMORIES.filter((x) => x.status === 'inspiration');

/** wspomnienia modułu; preferuje aktualnego przewodnika */
export function memoriesFor(id: CollectionId, guide?: MemoryCat | null): Memory[] {
  const list = SHOWN.filter((x) => x.modules.includes(id));
  if (!guide) return list;
  return [...list].sort((a, b) => Number(b.cats.includes(guide)) - Number(a.cats.includes(guide)));
}
