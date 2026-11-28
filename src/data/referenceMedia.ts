import type { CharacterId } from './types';

// ─────────────────────────────────────────────────────────────
//  Prawdziwe fotografie i filmy Hani i Skazy.
//  Umieść pliki w public/reference/<kot>/ i dopisz je poniżej.
//  Dopóki lista jest pusta, UI pokazuje wyraźnie oznaczony placeholder
//  zamiast generycznego zdjęcia kota.
// ─────────────────────────────────────────────────────────────

export interface MediaItem {
  src: string;
  kind: 'image' | 'video';
  caption?: string;
}

export const REFERENCE_MEDIA: Record<CharacterId, MediaItem[]> = {
  hania: [
    // { src: '/reference/hania/hania-01.jpg', kind: 'image', caption: 'Hania na parapecie' },
  ],
  skaza: [
    // { src: '/reference/skaza/skaza-01.mp4', kind: 'video', caption: 'Skaza w akcji' },
  ],
};
