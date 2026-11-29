import type { CatProfile, StructureConfig } from '../data/types';
import type { Assembly } from '../data/collection';
import type { Estimate } from './pricing';
import type { ValidationResult } from './validation';

// ─────────────────────────────────────────────────────────────
//  Zapytanie o wycenę.
//  STATUS: brak backendu. Jeśli VITE_QUOTE_ENDPOINT jest ustawione,
//  zapytanie jest wysyłane POST-em (JSON). W przeciwnym razie
//  generowany jest plik JSON ze specyfikacją do pobrania.
// ─────────────────────────────────────────────────────────────

export interface QuoteRequest {
  contact: { name: string; email: string; city: string; notes: string };
  profile: CatProfile;
  config: StructureConfig;
  /** konstrukcja z modułów kolekcji Boska Anomalia */
  assembly?: Assembly;
  estimate: Estimate;
  validation: Pick<ValidationResult, 'errors' | 'warnings' | 'issues'>;
  createdAt: string;
  version: 1;
}

const endpoint = import.meta.env.VITE_QUOTE_ENDPOINT as string | undefined;

export function quoteBackendConfigured() {
  return !!endpoint;
}

export async function submitQuote(req: QuoteRequest): Promise<'sent' | 'downloaded'> {
  if (endpoint) {
    const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req) });
    if (!res.ok) throw new Error(`Quote endpoint error ${res.status}`);
    return 'sent';
  }
  const blob = new Blob([JSON.stringify(req, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `zapytanie-drapaki-${req.config.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
