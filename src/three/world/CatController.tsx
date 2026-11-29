import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CHARACTERS, pick } from '../../data/characters';
import type { CharacterId } from '../../data/types';
import { useStore } from '../../state/store';
import { groundHeight, obstaclesFor, perchesFor, planJumps, type Perch, type Placed, type Poi, type Obstacle } from './navigation';
import { camCtl, catCommands, catRt, keys, nearPoi, type AnimName } from './runtime';
import { emitGuideEvent } from '../../lib/guideEvents';

// ─────────────────────────────────────────────────────────────
//  Sterowanie kotem: klawiatura (WASD/strzałki, Shift, Spacja, C, E, T),
//  klik/tap w podłogę lub element, autopilot (kolejka akcji) oraz
//  zachowania specyficzne dla Hani i Skazy.
// ─────────────────────────────────────────────────────────────

type Action =
  | { t: 'walk'; x: number; z: number; run?: boolean }
  | { t: 'jump'; x: number; y: number; z: number; perch: Perch | null }
  | { t: 'anim'; name: AnimName; dur: number }
  | { t: 'say'; text: string }
  | { t: 'focus'; id: string | null }
  | { t: 'face'; x: number; z: number }
  | { t: 'call'; fn: () => void };

interface Props {
  character: CharacterId;
  placed: Placed[];
  pois: Poi[];
  /** dodatkowe punkty/przeszkody (np. konstrukcja z kolekcji) */
  extra?: { perches: Perch[]; obstacles: Obstacle[] };
}

export const moveTarget = { x: 0, z: 0, active: false };
export const perchRequest = { id: null as string | null };
export const poiRequest = { id: null as string | null };

const tmp = new THREE.Vector3();

export function CatController({ character, placed, pois, extra }: Props) {
  const def = CHARACTERS[character];
  const perches = useMemo(() => [...placed.flatMap(perchesFor), ...(extra?.perches ?? [])], [placed, extra]);
  const obstacles = useMemo(() => [...placed.flatMap(obstaclesFor), ...(extra?.obstacles ?? [])], [placed, extra]);
  const queue = useRef<Action[]>([]);
  const cur = useRef<{ a: Action; t: number; from?: THREE.Vector3; dur?: number } | null>(null);
  const idleTime = useRef(0);
  const tourToken = useStore((s) => s.tourToken);
  const firstToken = useRef(tourToken);

  const say = (text: string) => useStore.getState().say(text, character);
  const perchById = (id: string) => perches.find((p) => p.id === id);
  const curY = () => catRt.pos.y;

  // ── planners ──────────────────────────────────────────────
  const clear = () => {
    queue.current = [];
    cur.current = null;
    catRt.speed = 0;
    if (catRt.anim !== 'jump') catRt.anim = 'idle';
  };

  const planDown = (dirX: number, dirZ: number): Action[] => {
    if (!catRt.perchId) return [];
    const p = perchById(catRt.perchId);
    // step down to a lower perch nearby if one is comfortable, else ground
    const lower = perches
      .filter((q) => q.id !== catRt.perchId && q.y < curY() - 0.1 && curY() - q.y < def.jumpReach * 0.9 && Math.hypot(q.x - catRt.pos.x, q.z - catRt.pos.z) < 0.9)
      .sort((a, b) => b.y - a.y)[0];
    if (lower && lower.y > 0.15) return [{ t: 'jump', x: lower.x, y: lower.y, z: lower.z, perch: lower }];
    const len = Math.hypot(dirX, dirZ) || 1;
    const out = (p?.r ?? 0.1) + 0.32;
    let gx = catRt.pos.x + (dirX / len) * out;
    let gz = catRt.pos.z + (dirZ / len) * out;
    ;[gx, gz] = pushOut(gx, gz);
    return [{ t: 'jump', x: gx, y: groundHeight(placed, gx, gz), z: gz, perch: null }];
  };

  const pushOut = (x: number, z: number): [number, number] => {
    for (const o of obstacles) {
      const dx = x - o.x;
      const dz = z - o.z;
      const d = Math.hypot(dx, dz);
      if (d < o.r) {
        const k = (o.r - d) / (d || 1);
        x += dx * k;
        z += dz * k;
      }
    }
    const R = Math.hypot(x, z);
    if (R > 6.2) {
      x *= 6.2 / R;
      z *= 6.2 / R;
    }
    return [x, z];
  };

  const planToPerch = (target: Perch, run = false): Action[] => {
    const acts: Action[] = [];
    let fromPerch = catRt.perchId;
    let fromY = curY();
    let path = planJumps({ y: fromY, perchId: fromPerch }, target, perches, def.jumpReach);
    if (!path && fromPerch) {
      // try from ground
      const dir = new THREE.Vector2(target.x - catRt.pos.x, target.z - catRt.pos.z);
      acts.push(...planDown(dir.x, dir.y));
      fromPerch = null;
      fromY = 0;
      path = planJumps({ y: 0, perchId: null }, target, perches, def.jumpReach);
    }
    if (!path) return [];
    if (!fromPerch && path.length) {
      const p0 = path[0];
      const dx = catRt.pos.x - p0.x;
      const dz = catRt.pos.z - p0.z;
      const d = Math.hypot(dx, dz) || 1;
      const off = p0.r + 0.32;
      const [ax, az] = pushOut(p0.x + (dx / d) * off, p0.z + (dz / d) * off);
      acts.push({ t: 'walk', x: ax, z: az, run });
    }
    for (const p of path) acts.push({ t: 'jump', x: p.x, y: p.y, z: p.z, perch: p });
    return acts;
  };

  const walkTo = (x: number, z: number, run = false): Action[] => {
    const acts: Action[] = [];
    if (catRt.perchId) acts.push(...planDown(x - catRt.pos.x, z - catRt.pos.z));
    const [px, pz] = pushOut(x, z);
    acts.push({ t: 'walk', x: px, z: pz, run });
    return acts;
  };

  const highestReachable = (filter?: (p: Perch) => boolean) => {
    const cands = perches.filter((p) => p.id.startsWith('main:') && (!filter || filter(p))).sort((a, b) => b.y - a.y);
    for (const p of cands) if (planJumps({ y: 0, perchId: null }, p, perches, def.jumpReach)) return p;
    return null;
  };

  // ── character behaviours at POIs ──────────────────────────
  const behave = (poiId: string): Action[] => {
    const poi = pois.find((p) => p.id === poiId);
    if (!poi) return [];
    const A: Action[] = [{ t: 'focus', id: poiId }];
    const isH = character === 'hania';
    const run = !isH;
    const approach = (dist: number) => {
      const dx = catRt.pos.x - poi.x;
      const dz = catRt.pos.z - poi.z;
      const d = Math.hypot(dx, dz) || 1;
      return walkTo(poi.x + (dx / d) * dist, poi.z + (dz / d) * dist, run);
    };
    if (poiId === 'grand') {
      const bed = perchById('grand:bed')!;
      if (isH) {
        A.push(...approach(0.75), { t: 'face', x: poi.x, z: poi.z }, { t: 'anim', name: 'sniff', dur: 1.4 }, { t: 'say', text: 'Za duże. Dla mnie wszystko jest za duże. I dobrze.' });
        A.push({ t: 'jump', x: bed.x - 0.18, y: bed.y, z: bed.z + 0.1, perch: bed }, { t: 'anim', name: 'sit', dur: 2.5 });
      } else {
        A.push(...approach(0.85), { t: 'face', x: poi.x, z: poi.z }, { t: 'anim', name: 'sniff', dur: 0.8 });
        A.push({ t: 'jump', x: bed.x, y: bed.y, z: bed.z, perch: bed }, { t: 'anim', name: 'spin', dur: 0.9 });
        A.push({ t: 'say', text: 'To legowisko jest ogromne. Jeszcze urosnę, więc idealnie.' }, { t: 'anim', name: 'stretch', dur: 1.5 }, { t: 'anim', name: 'sit', dur: 2 });
      }
    } else if (poiId === 'pod') {
      const mini = perchById('pod:mini')!;
      const roof = perchById('pod:pod')!;
      if (isH) {
        A.push(...walkTo(poi.x - 0.1, poi.z + 0.55), { t: 'face', x: poi.x - 0.1, z: poi.z }, { t: 'anim', name: 'peek', dur: 1.8 });
        A.push({ t: 'say', text: 'Domek z jednym wejściem. Strategicznie słusznie.' }, { t: 'anim', name: 'sit', dur: 1.2 });
        A.push(...walkTo(mini.x + 0.3, mini.z + 0.35), { t: 'jump', x: mini.x, y: mini.y, z: mini.z, perch: mini }, { t: 'anim', name: 'sit', dur: 1 });
        A.push({ t: 'say', text: 'Ten hamak? Wstępnie zatwierdzony. Wstępnie.' }, { t: 'anim', name: 'sit', dur: 2 });
      } else {
        A.push(...approach(0.6), { t: 'face', x: poi.x, z: poi.z }, { t: 'anim', name: 'sniff', dur: 1.2 });
        A.push({ t: 'say', text: 'To domek Hani. Za mały. Ale sprawdzę dach!' }, { t: 'jump', x: roof.x, y: roof.y, z: roof.z, perch: roof }, { t: 'anim', name: 'sit', dur: 1.2 });
        A.push({ t: 'say', text: 'Hania na mnie patrzy. Udaję, że nie widzę.' }, { t: 'anim', name: 'sit', dur: 2 });
      }
    } else if (poiId === 'materials') {
      A.push(...approach(0.7), { t: 'face', x: poi.x, z: poi.z }, { t: 'anim', name: 'sniff', dur: 1.2 });
      A.push({ t: 'say', text: pick(def.lines.materials) }, { t: 'call', fn: () => useStore.getState().setPanel('materials') }, { t: 'anim', name: 'sit', dur: 1.5 });
    } else if (poiId === 'structure') {
      if (isH) {
        const house = perches.find((p) => p.id.startsWith('main:') && p.kind === 'house');
        const hm = perches.filter((p) => p.id.startsWith('main:') && p.kind === 'hammock').sort((a, b) => a.y - b.y)[0];
        if (house) {
          const el = useStore.getState().config.elements.find((e) => `main:${e.id}` === house.id);
          const fz = house.z + ((el?.d ?? 40) / 2) * 0.01 + 0.25;
          A.push(...walkTo(house.x, fz), { t: 'face', x: house.x, z: house.z }, { t: 'anim', name: 'peek', dur: 1.8 }, { t: 'say', text: 'Tu się da schować. Odnotowuję.' });
        }
        if (hm) A.push(...planToPerchDeferred(hm), { t: 'anim', name: 'sit', dur: 1 }, { t: 'say', text: pick(def.lines.tour) }, { t: 'anim', name: 'sit', dur: 2.5 });
        if (!house && !hm) A.push(...approach(0.8), { t: 'anim', name: 'sniff', dur: 1.5 }, { t: 'say', text: 'Brak hamaka. Brak domku. Złożę skargę.' });
      } else {
        const top = highestReachable();
        A.push(...approach(0.9), { t: 'face', x: poi.x, z: poi.z }, { t: 'say', text: 'Słupek do sufitu?! Wchodzę. Nie pytam.' });
        if (top) A.push(...planToPerchDeferred(top, true), { t: 'anim', name: 'spin', dur: 0.6 }, { t: 'say', text: 'Platforma: stoi. Ja: stoję. Sukces!' }, { t: 'anim', name: 'sit', dur: 2.5 });
        else A.push({ t: 'say', text: 'Ej, nie mam gdzie wskoczyć! Dodaj platformę!' });
      }
    }
    return A;
  };

  /** defers path planning until the action is reached (position will have changed) */
  const planToPerchDeferred = (p: Perch, run = false): Action[] => [
    {
      t: 'call',
      fn: () => {
        const plan = planToPerch(p, run);
        if (!plan.length) say(pick(def.lines.warn));
        queue.current.unshift(...plan);
      },
    },
  ];

  const runTour = () => {
    clear();
    const seq = character === 'hania' ? ['pod', 'structure', 'grand'] : ['grand', 'structure', 'pod'];
    const acts: Action[] = [];
    seq.forEach((id, i) => {
      acts.push({ t: 'call', fn: () => queue.current.unshift(...behave(id)) });
      if (i < seq.length - 1) acts.push({ t: 'anim', name: 'idle', dur: 0.4 });
    });
    acts.push({ t: 'focus', id: null }, { t: 'say', text: character === 'hania' ? 'Koniec wycieczki. Teraz ty projektujesz. Ja nadzoruję.' : 'TO BYŁO SUPER. Jeszcze raz? Nie? To projektujemy!' });
    queue.current = acts;
  };

  // ── commands exposed to UI ────────────────────────────────
  useEffect(() => {
    catCommands.jump = () => {
      const fx = Math.sin(catRt.yaw);
      const fz = Math.cos(catRt.yaw);
      const cand = perches
        .filter((p) => p.y - curY() > 0.05 && p.y - curY() <= def.jumpReach && p.id !== catRt.perchId)
        .map((p) => {
          const dx = p.x - catRt.pos.x;
          const dz = p.z - catRt.pos.z;
          const d = Math.hypot(dx, dz);
          const facing = (dx * fx + dz * fz) / (d || 1);
          return { p, d, score: d - facing * 0.35 };
        })
        .filter((c) => c.d < 1.05)
        .sort((a, b) => a.score - b.score)[0];
      if (cand) {
        clear();
        queue.current.push({ t: 'jump', x: cand.p.x, y: cand.p.y, z: cand.p.z, perch: cand.p });
      } else if (!catRt.perchId) {
        // hop in place
        clear();
        queue.current.push({ t: 'jump', x: catRt.pos.x + fx * 0.25, y: curY(), z: catRt.pos.z + fz * 0.25, perch: null });
      }
    };
    catCommands.down = () => {
      if (!catRt.perchId) return;
      clear();
      queue.current.push(...planDown(Math.sin(catRt.yaw), Math.cos(catRt.yaw)));
    };
    catCommands.inspect = () => {
      if (!nearPoi.id) return;
      clear();
      queue.current.push(...behave(nearPoi.id));
    };
    catCommands.tour = runTour;
    catCommands.stop = () => {
      clear();
      useStore.getState().setFocus(null);
    };
  });

  useEffect(() => {
    if (tourToken !== firstToken.current) runTour();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourToken]);

  // ── keyboard ──────────────────────────────────────────────
  useEffect(() => {
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
    const down = (e: KeyboardEvent) => {
      if (isField(e.target)) return;
      const k = e.key.toLowerCase();
      keys.add(k);
      if (k === ' ') {
        e.preventDefault();
        catCommands.jump();
      }
      if (k === 'c') catCommands.down();
      if (k === 'f' || k === 'enter') catCommands.inspect();
      if (k === 't') catCommands.tour();
    };
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const blur = () => keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  // ── main loop ─────────────────────────────────────────────
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.08);
    const st = useStore.getState();

    // external requests (click-to-move / click-on-element)
    if (moveTarget.active) {
      moveTarget.active = false;
      clear();
      st.setFocus(null);
      queue.current.push(...walkTo(moveTarget.x, moveTarget.z, Math.hypot(moveTarget.x - catRt.pos.x, moveTarget.z - catRt.pos.z) > 2.2));
    }
    if (perchRequest.id) {
      const p = perchById(perchRequest.id);
      perchRequest.id = null;
      if (p) {
        clear();
        const plan = planToPerch(p, character === 'skaza');
        if (plan.length) queue.current.push(...plan, { t: 'anim', name: 'sit', dur: 1.2 }, { t: 'say', text: pick(def.lines.tour) });
        else say(character === 'hania' ? 'Tam? Za wysoko. Nawet dla szefowej. Dodaj stopień.' : 'Za wysoko nawet dla mnie! Dodaj coś pośrodku!');
      }
    }

    if (poiRequest.id) {
      const id = poiRequest.id;
      poiRequest.id = null;
      clear();
      queue.current.push(...behave(id));
    }

    // keyboard input
    let ix = 0;
    let iz = 0;
    if (keys.has('w') || keys.has('arrowup')) iz -= 1;
    if (keys.has('s') || keys.has('arrowdown')) iz += 1;
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
    if (keys.has('d') || keys.has('arrowright')) ix += 1;
    const running = keys.has('shift');
    const hasInput = ix !== 0 || iz !== 0;

    if (hasInput && cur.current?.a.t !== 'jump') {
      if (queue.current.length || cur.current) clear();
      if (st.focus) st.setFocus(null);
      // camera-relative direction
      const cy = camCtl.yaw;
      const dx = ix * Math.cos(cy) + iz * Math.sin(cy);
      const dz = -ix * Math.sin(cy) + iz * Math.cos(cy);
      const len = Math.hypot(dx, dz);
      const vx = dx / len;
      const vz = dz / len;
      const speed = running ? def.runSpeed : def.walkSpeed;
      const targetYaw = Math.atan2(vx, vz);
      catRt.yaw = lerpAngle(catRt.yaw, targetYaw, 1 - Math.exp(-dt * 12));
      if (catRt.perchId) {
        const p = perchById(catRt.perchId);
        const nx = catRt.pos.x + vx * speed * 0.5 * dt;
        const nz = catRt.pos.z + vz * speed * 0.5 * dt;
        if (p && Math.hypot(nx - p.x, nz - p.z) > p.r + 0.04) {
          queue.current.push(...planDown(vx, vz));
        } else {
          catRt.pos.x = nx;
          catRt.pos.z = nz;
          catRt.speed = speed * 0.5;
          catRt.anim = 'walk';
        }
      } else {
        const [nx, nz] = pushOut(catRt.pos.x + vx * speed * dt, catRt.pos.z + vz * speed * dt);
        catRt.pos.x = nx;
        catRt.pos.z = nz;
        catRt.pos.y += (groundHeight(placed, nx, nz) - catRt.pos.y) * Math.min(1, dt * 20);
        catRt.speed = speed;
        catRt.anim = running ? 'run' : 'walk';
      }
      idleTime.current = 0;
    } else if (!cur.current && queue.current.length === 0 && catRt.anim !== 'jump') {
      catRt.speed *= Math.exp(-dt * 10);
      if (catRt.speed < 0.05) {
        catRt.speed = 0;
        if (catRt.anim === 'walk' || catRt.anim === 'run') catRt.anim = 'idle';
      }
    }

    // action queue
    if (!cur.current && queue.current.length) {
      const a = queue.current.shift()!;
      cur.current = { a, t: 0, from: catRt.pos.clone() };
      if (a.t === 'jump') {
        const d = Math.hypot(a.x - catRt.pos.x, a.z - catRt.pos.z);
        cur.current.dur = 0.55 + d * 0.22 + Math.abs(a.y - catRt.pos.y) * 0.25;
      }
    }
    const c = cur.current;
    if (c) {
      c.t += dt;
      const a = c.a;
      switch (a.t) {
        case 'walk': {
          tmp.set(a.x - catRt.pos.x, 0, a.z - catRt.pos.z);
          const d = tmp.length();
          const speed = a.run ? def.runSpeed : def.walkSpeed;
          if (d < 0.04 || c.t > 12) {
            catRt.speed = 0;
            catRt.anim = 'idle';
            cur.current = null;
            break;
          }
          tmp.normalize();
          const sp = Math.min(speed, d * 4 + 0.3);
          catRt.yaw = lerpAngle(catRt.yaw, Math.atan2(tmp.x, tmp.z), 1 - Math.exp(-dt * 10));
          const [nx, nz] = pushOut(catRt.pos.x + tmp.x * sp * dt, catRt.pos.z + tmp.z * sp * dt);
          catRt.pos.x = nx;
          catRt.pos.z = nz;
          catRt.pos.y += (groundHeight(placed, nx, nz) - catRt.pos.y) * Math.min(1, dt * 20);
          catRt.speed = sp;
          catRt.anim = a.run && sp > def.walkSpeed ? 'run' : 'walk';
          catRt.perchId = null;
          break;
        }
        case 'jump': {
          const dur = c.dur ?? 0.7;
          const crouch = 0.16;
          const from = c.from!;
          catRt.anim = 'jump';
          catRt.speed = 0;
          const dx = a.x - from.x;
          const dz = a.z - from.z;
          if (Math.hypot(dx, dz) > 0.02) catRt.yaw = lerpAngle(catRt.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 14));
          const tt = Math.max(0, (c.t - crouch) / dur);
          catRt.jumpT = c.t < crouch ? (c.t / crouch) * 0.15 : 0.15 + Math.min(1, tt) * 0.85;
          if (c.t >= crouch) {
            const k = Math.min(1, tt);
            const e = k * k * (3 - 2 * k);
            const h = 0.12 + Math.abs(a.y - from.y) * 0.35 + Math.hypot(dx, dz) * 0.1;
            catRt.pos.x = from.x + dx * e;
            catRt.pos.z = from.z + dz * e;
            catRt.pos.y = from.y + (a.y - from.y) * k + 4 * h * k * (1 - k) * (a.y >= from.y ? 1 : 0.5);
            if (k >= 1) {
              catRt.pos.set(a.x, a.y, a.z);
              catRt.perchId = a.perch?.id ?? null;
              // only the final landing of a jump chain counts (intermediate perches are just the way up)
              if (a.perch && !queue.current.some((q) => q.t === 'jump')) emitGuideEvent('catLanded', { cat: character, perchId: a.perch.id, elementId: a.perch.elementId });
              catRt.grounded = !a.perch;
              catRt.anim = 'idle';
              catRt.jumpT = 0;
              cur.current = null;
            }
          }
          break;
        }
        case 'anim':
          catRt.anim = a.name;
          catRt.animT = c.t;
          catRt.speed = 0;
          if (c.t >= a.dur) {
            catRt.anim = 'idle';
            catRt.animT = 0;
            cur.current = null;
          }
          break;
        case 'face': {
          const ty = Math.atan2(a.x - catRt.pos.x, a.z - catRt.pos.z);
          catRt.yaw = lerpAngle(catRt.yaw, ty, 1 - Math.exp(-dt * 10));
          if (c.t > 0.35) cur.current = null;
          break;
        }
        case 'say':
          say(a.text);
          cur.current = null;
          queue.current.unshift({ t: 'anim', name: catRt.anim === 'sit' ? 'sit' : 'idle', dur: 1.1 });
          break;
        case 'focus':
          st.setFocus(a.id);
          cur.current = null;
          break;
        case 'call':
          cur.current = null;
          a.fn();
          break;
      }
      idleTime.current = 0;
    }

    // POI proximity
    let best: Poi | null = null;
    let bd = 1.25;
    for (const p of pois) {
      const d = Math.hypot(p.x - catRt.pos.x, p.z - catRt.pos.z);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    nearPoi.id = best?.id ?? null;
    nearPoi.label = best?.label ?? '';

    // idle chatter
    idleTime.current += dt;
    if (idleTime.current > 28) {
      idleTime.current = 0;
      st.sayLine('idle');
    }
  });

  return null;
}

function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
