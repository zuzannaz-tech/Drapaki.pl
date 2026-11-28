import type { StructureConfig } from '../data/types';

// ─────────────────────────────────────────────────────────────
//  Architektura pod przyszłą integrację AI image generation.
//
//  STATUS: NIESKONFIGUROWANE. Żaden dostawca nie jest podłączony,
//  więc UI pokazuje to wprost i NIE udaje wygenerowanych obrazów.
//
//  Integracja:
//   1. Zaimplementuj ImageProvider (np. backendowy endpoint, który
//      trzyma klucz API po stronie serwera — nigdy w przeglądarce).
//   2. Ustaw VITE_AI_IMAGE_ENDPOINT w .env.
//   3. registerProvider(new HttpImageProvider(endpoint)).
// ─────────────────────────────────────────────────────────────

export interface RenderRequest {
  prompt: string;
  config: StructureConfig;
  /** opcjonalny zrzut sceny 3D jako referencja kompozycji (data URL) */
  referenceImage?: string;
}

export interface ImageProvider {
  name: string;
  generate(req: RenderRequest): Promise<{ url: string }>;
}

class HttpImageProvider implements ImageProvider {
  name = 'http';
  constructor(private endpoint: string) {}
  async generate(req: RenderRequest) {
    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    if (!res.ok) throw new Error(`AI endpoint error ${res.status}`);
    return (await res.json()) as { url: string };
  }
}

let provider: ImageProvider | null = null;
const endpoint = import.meta.env.VITE_AI_IMAGE_ENDPOINT as string | undefined;
if (endpoint) provider = new HttpImageProvider(endpoint);

export function registerProvider(p: ImageProvider) {
  provider = p;
}

export function aiImageStatus(): { configured: boolean; name?: string } {
  return provider ? { configured: true, name: provider.name } : { configured: false };
}

export function buildPrompt(c: StructureConfig, description: string): string {
  return [
    'Luxury architectural cat furniture, editorial product photography, dark graphite studio, cinematic rim light,',
    `${description}.`,
    `Materials: ${c.materials.wood} wood, ${c.materials.metal} metal, ${c.materials.fabric} fabric, ${c.materials.rope} rope.`,
    `Base ${c.base.w}x${c.base.d} cm, ${c.posts.length} posts, ${c.elements.length} modules.`,
  ].join(' ');
}

export async function generateImage(req: RenderRequest) {
  if (!provider) throw new Error('AI image generation is not configured (VITE_AI_IMAGE_ENDPOINT).');
  return provider.generate(req);
}
