import * as THREE from 'three';
import type { CharacterId } from '../../data/types';

// ─────────────────────────────────────────────────────────────
//  Umaszczenie Hani i Skazy — malowane proceduralnie (per piksel)
//  na podstawie fotografii referencyjnych. Generowane raz i cache'owane.
//
//  Atlas ciała (UV0):  tułów | ogon | 4 łapy  (patrz REGIONS)
//  Tułów/łapy/ogon: u = kąt wokół osi (0 grzbiet, .25 prawy bok,
//  .5 brzuch, .75 lewy bok), v = wzdłuż (0 zad/nasada → 1 szyja/palce)
//  Głowa: UV sfery → malowanie w przestrzeni kierunku d (+z = przód,
//  +x = lewa strona kota).
// ─────────────────────────────────────────────────────────────

export type Region = 'torso' | 'tail' | 'FL' | 'FR' | 'HL' | 'HR';
export const REGIONS: Record<Region, [number, number, number, number]> = {
  torso: [0, 0, 1, 0.5],
  tail: [0, 0.5, 1, 0.125],
  FL: [0, 0.625, 0.5, 0.1875],
  FR: [0.5, 0.625, 0.5, 0.1875],
  HL: [0, 0.8125, 0.5, 0.1875],
  HR: [0.5, 0.8125, 0.5, 0.1875],
};

// ── noise ───────────────────────────────────────────────────
function hash(x: number, y: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x: number, y: number, s: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s);
  const b = hash(xi + 1, yi, s);
  const c = hash(xi, yi + 1, s);
  const d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, s: number, o = 4) {
  let f = 0;
  let amp = 0.5;
  let fr = 1;
  for (let i = 0; i < o; i++) {
    f += amp * vnoise(x * fr, y * fr, s + i * 17);
    fr *= 2.03;
    amp *= 0.5;
  }
  return f / (1 - Math.pow(0.5, o));
}
/** fbm periodic in u (no seam around the body) */
const wfbm = (u: number, v: number, ku: number, kv: number, s: number, o = 4) => fbm(u * ku, v * kv, s, o) * (1 - u) + fbm((u - 1) * ku, v * kv, s, o) * u;
const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const gauss = (d: THREE.Vector3, c: THREE.Vector3, sigma: number) => Math.exp(-d.distanceToSquared(c) / (2 * sigma * sigma));

// ── palettes (z fotografii) ─────────────────────────────────
const H = {
  black: hex('#0c0908'),
  blackWarm: hex('#1d1510'),
  rust: hex('#7d3b15'),
  orange: hex('#b8662b'),
  cream: hex('#d49a5c'),
  white: hex('#e9e3da'),
};
const K = {
  agoutiD: hex('#4b4239'),
  agoutiL: hex('#86786a'),
  stripe: hex('#1c1712'),
  stripeMid: hex('#3a3027'),
  cream: hex('#c9bba4'),
  bib: hex('#ddd2c0'),
  tan: hex('#a5784c'),
  paw: hex('#b6a68f'),
};

// ── body painters ───────────────────────────────────────────
type Painter = (u: number, v: number) => RGB;

const hania: Record<Region, Painter> = {
  torso: (u, v) => {
    let c = mix(H.black, H.blackWarm, fbm(u * 30, v * 30, 3, 3) * 0.6);
    const flank = Math.abs(Math.sin(2 * Math.PI * u));
    const P = wfbm(u, v, 3.2, 2.6, 11);
    const B = wfbm(u, v, 16, 4.5, 23);
    const shoulder = ss(0.55, 0.75, v) * (1 - ss(0.85, 0.95, v));
    const amt = ss(0.77, 0.86, P * 0.7 + B * 0.4 + flank * 0.06 + shoulder * 0.03);
    c = mix(c, mix(H.rust, H.orange, B * 0.7), amt * 0.8);
    // fine rust brindle hairs
    c = mix(c, H.rust, ss(0.72, 0.8, fbm(u * 60, v * 12, 29, 2)) * 0.35);
    // white chest blaze (ventral, toward neck)
    const dv = Math.abs(u - 0.5);
    const blaze = ss(0.0, 0.03, (v - 0.8) * 0.55 - dv) * ss(0.78, 0.86, v);
    c = mix(c, H.white, Math.min(1, blaze * 1.4));
    return c;
  },
  tail: (u, v) => {
    let c = mix(H.black, H.blackWarm, fbm(u * 10, v * 40, 5, 3) * 0.5);
    const B = wfbm(u, v, 6, 9, 41);
    const amt = ss(0.7, 0.8, B + (v < 0.55 ? 0.06 : -0.15));
    return mix(c, mix(H.rust, H.orange, B * 0.8), amt * 0.8);
  },
  FL: (u, v) => {
    const c = mix(H.black, H.blackWarm, fbm(u * 8, v * 20, 7, 3) * 0.5);
    // orange toes on the left front paw (as in the photos)
    const toes = ss(0.82, 0.92, v) * ss(0.55, 0.7, fbm(u * 6, v * 6, 9, 2) + 0.15);
    return mix(c, H.cream, toes);
  },
  FR: (u, v) => {
    const c = mix(H.black, H.blackWarm, fbm(u * 8, v * 20, 8, 3) * 0.5);
    const B = wfbm(u, v, 5, 6, 13);
    return mix(c, H.rust, ss(0.8, 0.88, B) * (1 - v) * 0.6);
  },
  HL: (u, v) => {
    const c = mix(H.black, H.blackWarm, fbm(u * 8, v * 20, 10, 3) * 0.5);
    const B = wfbm(u, v, 5, 5, 31);
    return mix(c, H.rust, ss(0.74, 0.82, B) * (1 - v * 0.8) * 0.8);
  },
  HR: (u, v) => mix(H.black, H.blackWarm, fbm(u * 8, v * 20, 12, 3) * 0.5),
};

function tabbyBase(u: number, v: number, s: number): RGB {
  const tick = fbm(u * 70, v * 40, s, 3);
  return mix(K.agoutiD, K.agoutiL, tick * 0.9);
}

const skaza: Record<Region, Painter> = {
  torso: (u, v) => {
    let c = tabbyBase(u, v, 2);
    const dvn = Math.abs(u - 0.5); // 0 = belly, .5 = spine
    const warp = wfbm(u, v, 3, 3, 5) * 0.9;
    const s = Math.sin((v * 8.5 + warp + dvn * 1.4) * Math.PI * 2);
    const stripes = ss(0.35, 0.75, s) * ss(0.14, 0.24, dvn);
    c = mix(c, mix(K.stripeMid, K.stripe, ss(0.6, 0.95, s)), stripes * 0.9);
    c = mix(c, K.stripe, ss(0.42, 0.48, dvn) * 0.85); // dorsal line
    const belly = 1 - ss(0.1, 0.17, dvn);
    let cream = K.cream;
    if (fbm(u * 14, v * 10, 19, 2) > 0.66) cream = K.stripeMid;
    c = mix(c, cream, belly * 0.9);
    // chest ruff / bib
    const bib = ss(0.74, 0.9, v) * (1 - ss(0.18, 0.32, dvn));
    return mix(c, K.bib, bib);
  },
  tail: (u, v) => {
    let c = tabbyBase(u, v, 4);
    const rings = ss(0.25, 0.7, Math.sin((v * 7 + fbm(u * 3, v * 3, 3, 2) * 0.3) * Math.PI * 2));
    c = mix(c, K.stripe, rings * 0.75 * (0.6 + 0.4 * ss(0.15, 0.4, Math.abs(u - 0.5))));
    return mix(c, K.stripe, ss(0.86, 0.95, v) * 0.85);
  },
  FL: (u, v) => skazaLeg(u, v, 1),
  FR: (u, v) => skazaLeg(u, v, 2),
  HL: (u, v) => skazaLeg(u, v, 3),
  HR: (u, v) => skazaLeg(u, v, 4),
};
function skazaLeg(u: number, v: number, s: number): RGB {
  let c = tabbyBase(u, v, 30 + s);
  const outer = ss(0.1, 0.3, Math.abs(u - 0.5));
  const rings = ss(0.3, 0.75, Math.sin((v * 5.5 + s * 0.3) * Math.PI * 2));
  c = mix(c, K.stripe, rings * outer * 0.75 * (1 - ss(0.7, 0.85, v)));
  c = mix(c, K.cream, (1 - outer) * 0.55);
  return mix(c, K.paw, ss(0.8, 0.9, v));
}

// ── head painters (direction space) ─────────────────────────
type HeadPainter = (d: THREE.Vector3, u: number, v: number) => RGB;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();

const haniaHead: HeadPainter = (d, u, v) => {
  let c = mix(H.black, H.blackWarm, fbm(u * 40, v * 20, 61, 3) * 0.55);
  // orange blaze on forehead / nose bridge (slightly off-centre, as in photos)
  const blaze = gauss(d, V(0.1, 0.42, 0.9), 0.06) + gauss(d, V(0.06, 0.24, 0.97), 0.045) * 0.9;
  c = mix(c, H.orange, ss(0.45, 0.8, blaze + (fbm(u * 30, v * 30, 7, 2) - 0.5) * 0.35) * 0.8);
  // white chin (continues into the chest blaze)
  c = mix(c, H.white, ss(0.45, 0.75, gauss(d, V(0, -0.9, 0.42), 0.16)) * 0.85);
  // light patch on the lower left part of the muzzle
  const patch = gauss(d, V(0.27, -0.42, 0.87), 0.09);
  c = mix(c, H.cream, ss(0.4, 0.7, patch + (fbm(u * 25, v * 25, 71, 2) - 0.5) * 0.3));
  // fine rust flecks on cheeks
  const fleck = fbm(u * 18, v * 18, 81, 3);
  c = mix(c, H.rust, ss(0.72, 0.8, fleck) * ss(0.3, 0.6, Math.abs(d.x)) * 0.7);
  return c;
};

const skazaHead: HeadPainter = (d, u, v) => {
  let c = tabbyBase(u, v, 90);
  // forehead "M" + crown stripes
  const crown = ss(0.25, 0.45, d.y) * ss(-0.2, 0.3, d.z);
  const lines = ss(0.55, 0.9, Math.cos(d.x * 34 + fbm(u * 5, v * 5, 91, 2) * 1.5));
  c = mix(c, K.stripe, crown * lines * 0.85);
  // cheek lines from the outer eye corner
  const ax = Math.abs(d.x);
  const cheekLine = Math.exp(-Math.pow((d.y - (0.06 - (ax - 0.45) * 0.45)) / 0.035, 2)) * ss(0.45, 0.6, ax) * ss(-0.5, 0.2, d.z);
  c = mix(c, K.stripe, cheekLine * 0.8);
  // tan nose bridge
  c = mix(c, K.tan, gauss(d, V(0, 0.12, 0.99), 0.09) * 0.8);
  // cream muzzle, whisker pads, chin and eye rims
  const muzzle = gauss(d, V(0, -0.42, 0.9), 0.2) + gauss(d, V(0, -0.85, 0.5), 0.22);
  c = mix(c, K.bib, ss(0.3, 0.65, muzzle));
  // lighter lower face / cheeks (Maine Coon kitten)
  c = mix(c, K.cream, ss(0.0, -0.35, d.y) * ss(0.1, 0.6, d.z) * 0.55);
  const rim = gauss(d, V(0.44, 0.06, 0.9), 0.09) + gauss(d, V(-0.44, 0.06, 0.9), 0.09);
  return mix(c, K.cream, ss(0.3, 0.8, rim) * 0.6);
};

// ── texture builders ────────────────────────────────────────
const cache = new Map<string, THREE.Texture>();

function fromPixels(key: string, w: number, h: number, fill: (img: Uint8ClampedArray) => void, srgb = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  fill(img.data);
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

export function bodyTexture(id: CharacterId, size = 512) {
  const P = id === 'hania' ? hania : skaza;
  return fromPixels(`body:${id}:${size}`, size, size, (px) => {
    for (const [name, [rx, ry, rw, rh]] of Object.entries(REGIONS) as [Region, number[]][]) {
      const x0 = Math.floor(rx * size);
      const x1 = Math.floor((rx + rw) * size);
      const yTop = Math.floor((1 - (ry + rh)) * size);
      const yBot = Math.floor((1 - ry) * size);
      for (let y = yTop; y < yBot; y++) {
        const v = 1 - (y - yTop + 0.5) / (yBot - yTop); // flipY: canvas top = high v
        for (let x = x0; x < x1; x++) {
          const u = (x - x0 + 0.5) / (x1 - x0);
          const c = P[name](u, v);
          const i = (y * size + x) * 4;
          px[i] = c[0];
          px[i + 1] = c[1];
          px[i + 2] = c[2];
          px[i + 3] = 255;
        }
      }
    }
  });
}

export function headTexture(id: CharacterId, w = 512) {
  const h = w / 2;
  const P = id === 'hania' ? haniaHead : skazaHead;
  const d = new THREE.Vector3();
  return fromPixels(`head:${id}:${w}`, w, h, (px) => {
    for (let y = 0; y < h; y++) {
      const v = 1 - (y + 0.5) / h;
      const theta = (1 - v) * Math.PI;
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w;
        const phi = u * Math.PI * 2;
        d.set(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
        const c = P(d, u, v);
        const i = (y * w + x) * 4;
        px[i] = c[0];
        px[i + 1] = c[1];
        px[i + 2] = c[2];
        px[i + 3] = 255;
      }
    }
  });
}

/** equirect iris texture; front of the eye = u .25, v .5 */
export function irisTexture(inner: string, outer: string) {
  const w = 256;
  const h = 128;
  const A = hex(inner);
  const B = hex(outer);
  const limbus = hex('#2a2414');
  return fromPixels(`iris:${inner}:${outer}`, w, h, (px) => {
    const cx = w * 0.25;
    const cy = h * 0.5;
    const R = 26;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy) / R;
        const ang = Math.atan2(dy, dx);
        let c: RGB;
        if (r > 1.05) c = limbus;
        else {
          const fib = fbm(ang * 9, r * 3, 5, 3);
          c = mix(A, B, Math.min(1, r * 0.9 + (fib - 0.5) * 0.5));
          c = mix(c, limbus, ss(0.86, 1.05, r));
          // vertical slit pupil
          const slit = Math.abs(dx) / 3.6 + Math.pow(Math.abs(dy) / 22, 2);
          c = mix(c, [6, 5, 4], 1 - ss(0.85, 1.15, slit));
        }
        const i = (y * w + x) * 4;
        px[i] = c[0];
        px[i + 1] = c[1];
        px[i + 2] = c[2];
        px[i + 3] = 255;
      }
  });
}

/** fine directional fur normal map (shared) */
export function furNormalTexture() {
  const n = 256;
  const t = fromPixels(
    'fur-normal',
    n,
    n,
    (px) => {
      const hgt = new Float32Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) hgt[y * n + x] = fbm((x / n) * 64, (y / n) * 10, 3, 3) * 0.7 + hash(x, y, 9) * 0.3;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const l = hgt[y * n + ((x + n - 1) % n)];
          const r = hgt[y * n + ((x + 1) % n)];
          const u = hgt[((y + n - 1) % n) * n + x];
          const d = hgt[((y + 1) % n) * n + x];
          const nx = (l - r) * 2.5;
          const ny = (d - u) * 2.5;
          const len = Math.hypot(nx, ny, 1);
          const i = (y * n + x) * 4;
          px[i] = ((nx / len) * 0.5 + 0.5) * 255;
          px[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
          px[i + 2] = (1 / len) * 255;
          px[i + 3] = 255;
        }
    },
    false,
  );
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.channel = 1;
  return t;
}

/** per-texel random strand heights for shell fur */
export function strandTexture() {
  const n = 256;
  const t = fromPixels(
    'strands',
    n,
    n,
    (px) => {
      for (let i = 0; i < n * n; i++) {
        const v = Math.pow(hash(i % n, (i / n) | 0, 77), 0.75) * 255;
        px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
        px[i * 4 + 3] = 255;
      }
    },
    false,
  );
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}
