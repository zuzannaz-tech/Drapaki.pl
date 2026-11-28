import { MODULES } from '../data/modules';
import type { StructureConfig, ValidationIssue } from '../data/types';
import { elementCenter, findPost, hasWall, perchTop, postHeight, resolveSpan, wallZ } from './geometry';
import type { Recommendations } from './recommend';

// ─────────────────────────────────────────────────────────────
//  Walidacja geometrii, podparcia i sposobu mocowania.
//
//  WAŻNE: to wstępna, HEURYSTYCZNA kontrola projektowa.
//  Nie generuje deklaracji wytrzymałości. Każdy projekt przed
//  produkcją wymaga weryfikacji konstrukcyjnej na podstawie
//  rzeczywistych danych materiałowych i sposobu montażu.
// ─────────────────────────────────────────────────────────────

const ARM_REACH = 32; // maks. wysięg wspornika od osi słupka (cm) — założenie projektowe

export interface ValidationResult {
  issues: ValidationIssue[];
  errors: number;
  warnings: number;
  /** 0–100, wskaźnik zgodności z regułami (NIE jest miarą wytrzymałości) */
  score: number;
  maxHeight: number;
}

export function validate(c: StructureConfig, rec: Recommendations): ValidationResult {
  const issues: ValidationIssue[] = [];
  const err = (code: string, message: string, elementId?: string) => issues.push({ severity: 'error', code, message, elementId });
  const warn = (code: string, message: string, elementId?: string) => issues.push({ severity: 'warning', code, message, elementId });
  const info = (code: string, message: string, elementId?: string) => issues.push({ severity: 'info', code, message, elementId });

  const hw = c.base.w / 2;
  const hd = c.base.d / 2;
  const wall = hasWall(c);
  const ceilingMount = c.mount === 'floor-ceiling' || c.mount === 'hybrid';
  const anchored = wall || ceilingMount;

  // ── Słupki ────────────────────────────────────────────────
  if (c.posts.length === 0 && c.mount !== 'wall-system') err('no-posts', 'Konstrukcja bez słupków wymaga trybu „System ścienny”.');

  let maxHeight = c.base.thickness;
  for (const p of c.posts) {
    const h = postHeight(p, c);
    maxHeight = Math.max(maxHeight, h);
    if (Math.abs(p.x) > hw - p.diameter / 2 || Math.abs(p.z) > hd - p.diameter / 2) {
      err('post-outside', `Słupek ${p.id.toUpperCase()} wychodzi poza podstawę.`);
    }
    if (p.toCeiling && !ceilingMount) {
      err('ceiling-mount', `Słupek ${p.id.toUpperCase()} sięga sufitu — wymaga mocowania „Podłoga–sufit” lub „Hybrydowa”.`);
    }
    if (p.diameter < rec.minPostDiameter) {
      warn('post-thin', `Słupek ${p.id.toUpperCase()}: Ø${p.diameter} cm < rekomendowane Ø${rec.minPostDiameter} cm dla ${rec.designWeightKg} kg.`);
    }
  }
  if (c.mount === 'floor-ceiling' && !c.posts.some((p) => p.toCeiling)) {
    err('no-ceiling-post', 'Tryb „Podłoga–sufit” wymaga co najmniej jednego słupka sięgającego sufitu.');
  }
  if (c.posts.some((p) => p.toCeiling) && (c.ceilingHeight < 220 || c.ceilingHeight > 340)) {
    warn('ceiling-range', `Wysokość sufitu ${c.ceilingHeight} cm poza typowym zakresem systemu rozporowego (220–340 cm) — wymaga indywidualnego rozwiązania.`);
  }

  // ── Elementy ──────────────────────────────────────────────
  for (const e of c.elements) {
    const m = MODULES[e.type];
    maxHeight = Math.max(maxHeight, e.y + e.h);

    if (m.needsWall && !wall) {
      err('needs-wall', `${m.label}: wymaga mocowania ściennego (zmień typ konstrukcji).`, e.id);
      continue;
    }

    if (m.needsTwoPosts || (e.type === 'hammock' && e.variant === 'between-posts')) {
      const s = resolveSpan(c, e);
      if (!s) {
        err('span-posts', `${m.label}: wybierz dwa istniejące słupki.`, e.id);
        continue;
      }
      if (s.a.id === s.b.id) err('span-same', `${m.label}: słupki muszą być różne.`, e.id);
      const maxSpan = e.type === 'hammock' ? 90 : e.type === 'bridge' ? 120 : 140;
      const minSpan = e.type === 'hammock' ? 30 : 20;
      if (s.len > maxSpan) err('span-long', `${m.label}: rozpiętość ${Math.round(s.len)} cm > dopuszczalne w systemie ${maxSpan} cm.`, e.id);
      if (s.len < minSpan) err('span-short', `${m.label}: rozpiętość ${Math.round(s.len)} cm jest zbyt mała.`, e.id);
      const topLimit = Math.min(postHeight(s.a, c), postHeight(s.b, c));
      if (e.y > topLimit - 4) err('span-high', `${m.label}: montaż na ${e.y} cm powyżej krótszego słupka (${topLimit} cm).`, e.id);
      if (e.type === 'hammock' && s.len < rec.minHammockW) warn('hammock-small', `Hamak: rozpiętość ${Math.round(s.len)} cm < rekomendowane ${rec.minHammockW} cm.`, e.id);
      continue;
    }

    if (e.type === 'shelf') {
      if (e.w < rec.minPlatformW) warn('small', `Półka: szerokość ${e.w} cm < rekomendowane ${rec.minPlatformW} cm.`, e.id);
      if (e.d < rec.minPlatformD * 0.75) warn('small', `Półka: głębokość ${e.d} cm może być zbyt mała dla ${rec.designWeightKg} kg.`, e.id);
      continue;
    }

    // Podparcie
    const onBase = e.y <= c.base.thickness + 1;
    const ctr = elementCenter(c, e);
    if (onBase) {
      const inside = Math.abs(ctr.x) <= hw && Math.abs(ctr.z) <= hd;
      if (!inside && e.y > 0) warn('base-edge', `${m.label}: środek poza podstawą — element zawiśnie nad krawędzią.`, e.id);
    } else {
      const attached = findPost(c, e.postId);
      let supported = false;
      if (attached) {
        const dist = Math.hypot(ctr.x - attached.x, ctr.z - attached.z);
        if (dist > ARM_REACH + Math.max(e.w, e.d) / 2) err('arm-reach', `${m.label}: zbyt daleko od słupka ${attached.id.toUpperCase()} (${Math.round(dist)} cm).`, e.id);
        else supported = true;
        if (e.y + (e.type === 'house' ? e.h : 0) > postHeight(attached, c)) err('above-post', `${m.label}: montaż powyżej słupka ${attached.id.toUpperCase()}.`, e.id);
      } else {
        // szukaj najbliższego słupka zdolnego do podparcia
        for (const p of c.posts) {
          const dist = Math.hypot(ctr.x - p.x, ctr.z - p.z);
          if (dist <= ARM_REACH + Math.max(e.w, e.d) / 2 && e.y <= postHeight(p, c)) supported = true;
        }
        if (!supported && wall && Math.abs(ctr.z - wallZ(c)) < e.d / 2 + 20) {
          supported = true;
          info('wall-anchor', `${m.label}: podparcie przez ścianę — dobór kotew po weryfikacji ściany.`, e.id);
        }
      }
      if (!supported) err('floating', `${m.label} na ${e.y} cm nie ma podparcia (brak słupka w zasięgu wspornika).`, e.id);
    }

    // Kolizje ze słupkami
    if (e.type !== 'hammock' && e.type !== 'arc') {
      for (const p of c.posts) {
        if (p.id === e.postId) continue;
        const inX = Math.abs(p.x - ctr.x) < e.w / 2 + p.diameter / 2 - 1;
        const inZ = Math.abs(p.z - ctr.z) < e.d / 2 + p.diameter / 2 - 1;
        const ph = postHeight(p, c);
        if (inX && inZ && ph > e.y && e.type !== 'platform') warn('collision', `${m.label} koliduje ze słupkiem ${p.id.toUpperCase()}.`, e.id);
      }
    }

    // Gabaryty względem kota
    if (e.type === 'platform' && (e.w < rec.minPlatformW || e.d < rec.minPlatformD)) {
      warn('small', `Platforma ${e.w}×${e.d} cm < rekomendowane ${rec.minPlatformW}×${rec.minPlatformD} cm dla ${rec.designWeightKg} kg.`, e.id);
    }
    if (e.type === 'hammock' && e.w < rec.minHammockW) warn('hammock-small', `Hamak ${e.w} cm < rekomendowane ${rec.minHammockW} cm.`, e.id);
    if (e.type === 'bed' && e.w < rec.minBedDiameter) warn('bed-small', `Legowisko Ø${e.w} cm < rekomendowane Ø${rec.minBedDiameter} cm.`, e.id);
    if (e.type === 'house') {
      const entry = Math.min(e.w, e.h) * 0.48;
      if (entry < rec.minHouseEntry) warn('entry-small', `Domek: wejście ok. Ø${Math.round(entry)} cm < rekomendowane Ø${rec.minHouseEntry} cm.`, e.id);
    }
    if (e.type === 'tunnel' && e.d < rec.minHouseEntry + 6) warn('tunnel-small', `Tunel Ø${e.d} cm może być ciasny.`, e.id);
  }

  // ── Stateczność (wolnostojąca) ────────────────────────────
  const minBase = Math.min(c.base.w, c.base.d);
  const ratio = maxHeight / minBase;
  if (!anchored) {
    if (ratio > 3) err('tip-over', `Smukłość ${ratio.toFixed(1)}:1 (wys./krótszy bok podstawy) — wolnostojąca konstrukcja wymaga kotwienia lub szerszej podstawy.`);
    else if (ratio > 2) warn('tip-over', `Smukłość ${ratio.toFixed(1)}:1 — przy obciążeniu dynamicznym ok. ${rec.dynamicLoadKg} kg zalecane kotwienie antywywrotne.`);

    // wysięg poza podstawę
    for (const e of c.elements) {
      if (e.y < 30) continue;
      const ctr = elementCenter(c, e);
      const over = Math.max(Math.abs(ctr.x) - hw, Math.abs(ctr.z) - hd);
      if (over > 8) warn('overhang', `${MODULES[e.type].label} na ${e.y} cm wystaje ${Math.round(over)} cm poza podstawę — moment wywracający.`, e.id);
    }
  }

  // ── Dostępność (przewyższenia) ────────────────────────────
  const tops = [0, c.base.thickness, ...c.elements.map(perchTop).filter((v): v is number => v !== null)].sort((a, b) => a - b);
  const climbTop = Math.max(0, ...c.posts.filter((p) => p.climbable).map((p) => postHeight(p, c)));
  for (let i = 1; i < tops.length; i++) {
    const gap = tops[i] - tops[i - 1];
    if (gap > rec.maxStepHeight) {
      if (tops[i] <= climbTop) info('step-climb', `Przewyższenie ${Math.round(gap)} cm (do ${Math.round(tops[i])} cm) pokonywane po słupku z sizalem.`);
      else warn('step', `Przewyższenie ${Math.round(gap)} cm (do ${Math.round(tops[i])} cm) > rekomendowane ${rec.maxStepHeight} cm — dodaj poziom pośredni.`);
    }
  }

  // ── Informacje stałe ──────────────────────────────────────
  if (wall) info('wall-verify', 'Mocowanie ścienne: wymagana weryfikacja rodzaju ściany (beton / cegła / G-K) i dobór kotew przez montażystę.');
  if (ceilingMount) info('ceiling-verify', 'Rozpór podłoga–sufit: wymagany pomiar wysokości w kilku punktach i ocena nośności stropu.');
  info('disclaimer', 'Kontrola heurystyczna. System nie wystawia deklaracji wytrzymałości — wymagana weryfikacja konstrukcyjna na podstawie rzeczywistych danych.');

  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const score = Math.max(0, 100 - errors * 22 - warnings * 7);
  return { issues, errors, warnings, score, maxHeight };
}
