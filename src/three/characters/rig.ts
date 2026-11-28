import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ANATOMY, RIG_SPEC, TAIL_BONES, type Anatomy } from '../../data/anatomy';
import type { CharacterId } from '../../data/types';
import { REGIONS, type Region } from './coat';

// ─────────────────────────────────────────────────────────────
//  Proceduralny model kota zbudowany na szkielecie RIG_SPEC:
//  • tułów + łapy + ogon = JEDNA siatka skórowana (gładkie zgięcia)
//  • głowa, oczy, uszy = części sztywne podpięte do kości
//  • ten sam szkielet / te same nazwy obowiązują przyszłe GLB
// ─────────────────────────────────────────────────────────────

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const gauss = (d: THREE.Vector3, c: THREE.Vector3, s: number) => Math.exp(-d.distanceToSquared(c) / (2 * s * s));

/** Rest-pose joint positions in cat space (m, +Z forward, feet on Y=0). */
export function jointPositions(A: Anatomy): Record<string, THREE.Vector3> {
  const L = A.bodyLen;
  const J: Record<string, THREE.Vector3> = {};
  J.Root = v3();
  J.Hips = v3(0, A.hipH, -L / 2);
  J.Spine1 = v3(0, A.hipH + 0.006, -L / 2 + L * 0.33);
  J.Spine2 = v3(0, (A.hipH + A.shoulderH) / 2 + 0.004, -L / 2 + L * 0.66);
  J.Chest = v3(0, A.shoulderH, L / 2);
  J.Neck = v3(0, A.shoulderH + A.chestR * 0.45, L / 2 + A.chestR * 0.55);
  J.Head = J.Neck.clone().add(v3(0, A.neckLen * 0.78, A.neckLen * 0.62));
  const fx = A.chestR * 0.6 * A.bodySX;
  const hx = A.hipR * 0.62 * A.bodySX;
  for (const [s, k] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    J[`UpperArm_${k}`] = v3(s * fx, A.shoulderH - A.chestR * 0.35, L / 2 - 0.004);
    J[`ForeArm_${k}`] = v3(s * fx, A.shoulderH * 0.53, L / 2 - 0.024);
    J[`Paw_${k}`] = v3(s * fx, A.pawR * 1.25, L / 2 - 0.012);
    J[`Thigh_${k}`] = v3(s * hx, A.hipH - A.hipR * 0.3, -L / 2 + 0.012);
    J[`Shin_${k}`] = v3(s * hx, A.hipH * 0.52, -L / 2 + 0.036);
    J[`Foot_${k}`] = v3(s * hx, A.hipH * 0.24, -L / 2 - 0.022);
  }
  // face anchors (head-local → world)
  const hs = headShape(A);
  const N = (x: number, y: number, z: number) => v3(x, y, z).normalize();
  const eyeDir = (s: number) => N(s * A.eyeSpread, 0.14, 0.88);
  J.Jaw = J.Head.clone().add(v3(0, -A.headH * 0.55, A.headD * 0.35));
  for (const [s, k] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    J[`Eye_${k}`] = J.Head.clone().add(hs(eyeDir(s)).addScaledVector(eyeDir(s), -A.eyeR * 0.5));
    J[`Ear_${k}`] = J.Head.clone().add(hs(N(s * A.earSpread, 0.8, -0.08)).add(v3(0, -A.earH * 0.12, 0)));
  }
  const t0 = v3(0, A.hipH + A.hipR * 0.25, -L / 2 - A.hipR * 0.85);
  const seg = A.tailLen / TAIL_BONES;
  for (let i = 0; i < TAIL_BONES; i++) {
    const droop = 0.22 + i * 0.05;
    J[`Tail${i + 1}`] = t0.clone().add(v3(0, -Math.sin(droop) * seg * i, -Math.cos(droop) * seg * i));
  }
  return J;
}

// ── head shape ──────────────────────────────────────────────
export function headShape(A: Anatomy) {
  const N = (x: number, y: number, z: number) => v3(x, y, z).normalize();
  const m = N(0, -0.38, 0.92);
  const chin = N(0, -0.8, 0.6);
  const stop = N(0, 0.25, 0.97);
  const pads = [N(0.28, -0.36, 0.9), N(-0.28, -0.36, 0.9)];
  const eyes = [N(A.eyeSpread, 0.14, 0.88), N(-A.eyeSpread, 0.14, 0.88)];
  return (d: THREE.Vector3): THREE.Vector3 => {
    const p = v3(d.x * A.headW, d.y * A.headH, d.z * A.headD);
    // lower face: triangular (Hania) or broad (Skaza)
    p.x *= 1 + (A.cheeks - 1) * ss(0.15, -0.55, d.y);
    const gm = gauss(d, m, 0.28);
    p.x *= lerp(1, A.muzzleW, gm * 0.5);
    p.add(v3(0, -0.15, 1).multiplyScalar(A.muzzle * gm));
    pads.forEach((c, i) => p.add(v3(i ? -0.35 : 0.35, 0, 1).multiplyScalar(A.muzzle * 0.32 * gauss(d, c, 0.13))));
    p.add(v3(0, -0.2, 0.6).multiplyScalar(A.muzzle * 0.35 * gauss(d, chin, 0.2)));
    if (d.y > 0.35) p.y -= (d.y - 0.35) * A.headH * 0.28;
    p.z -= A.headD * 0.06 * gauss(d, stop, 0.12);
    eyes.forEach((c) => p.addScaledVector(d, -A.eyeR * 0.55 * gauss(d, c, 0.14)));
    if (d.z < 0) p.z *= 1.06;
    return p;
  };
}

function headGeometry(A: Anatomy, segW: number, segH: number) {
  const g = new THREE.SphereGeometry(1, segW, segH);
  const shape = headShape(A);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const fur = new Float32Array(pos.count);
  const uv1 = new Float32Array(pos.count * 2);
  const d = v3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const p = shape(d);
    pos.setXYZ(i, p.x, p.y, p.z);
    // fur: short on the face, longer on cheeks ruff and crown/back
    const face = ss(0.3, 0.8, d.z) * (1 - ss(-0.6, -0.9, d.y));
    const ruff = ss(0.45, 0.85, Math.abs(d.x)) * ss(0.1, -0.5, d.y);
    fur[i] = A.fur.head * (1 - face * 0.65) + (A.fur.ruff - A.fur.head) * ruff * 0.5;
    uv1[i * 2] = (uv.getX(i) * Math.PI * 2 * A.headW) / 0.2;
    uv1[i * 2 + 1] = (uv.getY(i) * Math.PI * A.headH) / 0.2;
  }
  g.setAttribute('furLen', new THREE.BufferAttribute(fur, 1));
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  g.computeVertexNormals();
  return g;
}

function earGeometry(w: number, h: number, inner = false) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.quadraticCurveTo(-w * 0.42, h * 0.62, -w * 0.06, h * 0.97);
  s.quadraticCurveTo(0, h * 1.02, w * 0.06, h * 0.97);
  s.quadraticCurveTo(w * 0.42, h * 0.62, w / 2, 0);
  s.quadraticCurveTo(0, -h * 0.06, -w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: inner ? 0.0006 : 0.0024, bevelEnabled: !inner, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1, curveSegments: 10 });
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (w / 2);
    const y = pos.getY(i) / h;
    pos.setZ(i, pos.getZ(i) + x * x * w * 0.38 * (1 - y * 0.5)); // cupped
  }
  g.computeVertexNormals();
  return g;
}

// ── skinned tubes ───────────────────────────────────────────
interface Part {
  geo: THREE.BufferGeometry;
}
interface TubeOpts {
  pts: THREE.Vector3[];
  bones: number[];
  radius: (t: number) => number;
  sx: number;
  sy?: (t: number) => number;
  dy?: (t: number) => number;
  radial: number;
  rings: number;
  region: Region;
  fur: (t: number, a: number) => number;
}

function tube(o: TubeOpts): Part {
  const curve = new THREE.CatmullRomCurve3(o.pts, false, 'centripetal', 0.5);
  const segLen = o.pts.slice(1).map((p, i) => p.distanceTo(o.pts[i]));
  const total = segLen.reduce((a, b) => a + b, 0);
  const [rx, ry, rw, rh] = REGIONS[o.region];
  const nv = (o.rings + 1) * (o.radial + 1);
  const P = new Float32Array(nv * 3);
  const UV = new Float32Array(nv * 2);
  const UV1 = new Float32Array(nv * 2);
  const FUR = new Float32Array(nv);
  const SI = new Uint16Array(nv * 4);
  const SW = new Float32Array(nv * 4);
  let rMax = 0;
  for (let j = 0; j <= o.rings; j++) rMax = Math.max(rMax, o.radius(j / o.rings));
  const up = v3(0, 1, 0);
  const fwd = v3(0, 0, 1);
  let vi = 0;
  for (let j = 0; j <= o.rings; j++) {
    const t = j / o.rings;
    const c = curve.getPointAt(t);
    const T = curve.getTangentAt(t);
    const ref = Math.abs(T.y) > 0.75 ? fwd : up;
    const Nn = ref.clone().addScaledVector(T, -ref.dot(T)).normalize();
    const B = T.clone().cross(Nn);
    // polyline segment for skin weights
    let s = t * total;
    let k = 0;
    while (k < segLen.length - 1 && s > segLen[k]) s -= segLen[k++];
    const lt = Math.min(1, s / segLen[k]);
    const w: [number, number][] = [[o.bones[k], 1]];
    if (lt > 0.6 && k + 1 < o.bones.length && o.bones[k + 1] !== o.bones[k]) w.push([o.bones[k + 1], ((lt - 0.6) / 0.4) * 0.5]);
    if (lt < 0.4 && k > 0 && o.bones[k - 1] !== o.bones[k]) w.push([o.bones[k - 1], ((0.4 - lt) / 0.4) * 0.5]);
    const sum = w.reduce((a, b) => a + b[1], 0);
    const r = o.radius(t);
    const sy = o.sy ? o.sy(t) : 1;
    const dy = o.dy ? o.dy(t) : 0;
    for (let i = 0; i <= o.radial; i++) {
      const u = i / o.radial;
      const a = u * Math.PI * 2;
      const p = c.clone().addScaledVector(Nn, Math.cos(a) * r * sy).addScaledVector(B, Math.sin(a) * r * o.sx);
      p.y += dy;
      P.set([p.x, p.y, p.z], vi * 3);
      UV.set([rx + u * rw, ry + t * rh], vi * 2);
      UV1.set([(u * Math.PI * 2 * rMax) / 0.2, (t * total) / 0.2], vi * 2);
      FUR[vi] = o.fur(t, a);
      for (let q = 0; q < 4; q++) {
        SI[vi * 4 + q] = w[q] ? w[q][0] : 0;
        SW[vi * 4 + q] = w[q] ? w[q][1] / sum : 0;
      }
      vi++;
    }
  }
  const idx: number[] = [];
  const row = o.radial + 1;
  for (let j = 0; j < o.rings; j++)
    for (let i = 0; i < o.radial; i++) {
      const a = j * row + i;
      const b = a + row;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  g.setAttribute('uv1', new THREE.BufferAttribute(UV1, 2));
  g.setAttribute('furLen', new THREE.BufferAttribute(FUR, 1));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  g.setIndex(idx);
  return { geo: g };
}

/** rigid blob (paws) bound 100% to one bone, UV into the bottom of a leg region */
function blob(center: THREE.Vector3, scale: THREE.Vector3, bone: number, region: Region, fur: number): Part {
  const g = new THREE.SphereGeometry(1, 14, 10);
  g.scale(scale.x, scale.y, scale.z);
  g.translate(center.x, center.y, center.z);
  const n = g.attributes.position.count;
  const [rx, ry, rw, rh] = REGIONS[region];
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const UV1 = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    UV1[i * 2] = uv.getX(i) * 0.3;
    UV1[i * 2 + 1] = uv.getY(i) * 0.2;
    uv.setXY(i, rx + uv.getX(i) * rw, ry + rh * (0.9 + 0.08 * (1 - uv.getY(i))));
  }
  g.setAttribute('uv1', new THREE.BufferAttribute(UV1, 2));
  g.setAttribute('furLen', new THREE.BufferAttribute(new Float32Array(n).fill(fur), 1));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 === 0 ? bone : 0)), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
  g.deleteAttribute('normal');
  return { geo: g };
}

// ── model ───────────────────────────────────────────────────
export interface CatMaterials {
  fur: THREE.Material;
  head: THREE.Material;
  eye: THREE.Material;
  dark: THREE.Material;
  nose: THREE.Material;
  earOuter: THREE.Material;
  earInner: THREE.Material;
  hair: THREE.Material;
  tuft: THREE.Material;
  whisker: THREE.LineBasicMaterial;
}

export interface CatModel {
  root: THREE.Group;
  bones: Record<string, THREE.Bone>;
  body: THREE.SkinnedMesh;
  head: THREE.Mesh;
  bodyGeo: THREE.BufferGeometry;
  headGeo: THREE.BufferGeometry;
  skeleton: THREE.Skeleton;
}

export function buildCatModel(id: CharacterId, mats: CatMaterials, detail: 'high' | 'low'): CatModel {
  const A = ANATOMY[id];
  const J = jointPositions(A);
  const hi = detail === 'high';

  // bones (identity rest rotations, positions relative to parent)
  const bones: Record<string, THREE.Bone> = {};
  const list: THREE.Bone[] = [];
  const index: Record<string, number> = {};
  const head = headShape(A);
  const N = (x: number, y: number, z: number) => v3(x, y, z).normalize();
  for (const [name, parent] of RIG_SPEC) {
    const b = new THREE.Bone();
    b.name = name;
    if (parent) {
      b.position.copy(J[name]).sub(J[parent]);
      bones[parent].add(b);
    }
    bones[name] = b;
    index[name] = list.length;
    list.push(b);
  }
  const bi = (n: string) => index[n];

  // ── skinned body ──
  const radial = hi ? 28 : 18;
  const torsoPts = [J.Hips.clone().add(v3(0, -0.004, -A.hipR * 0.98)), J.Hips, J.Spine1, J.Spine2, J.Chest, J.Neck, J.Neck.clone().lerp(J.Head, 1.05)];
  const lens = torsoPts.slice(1).map((p, i) => p.distanceTo(torsoPts[i]));
  const tot = lens.reduce((a, b) => a + b, 0);
  const fr: number[] = [0];
  lens.forEach((l) => fr.push(fr[fr.length - 1] + l / tot));
  const keys: [number, number][] = [
    [fr[1], A.hipR],
    [fr[2], (A.hipR + A.waistR) / 2],
    [fr[3], A.waistR],
    [fr[4], A.chestR],
    [fr[5], A.neckR * 1.25],
    [1, A.neckR],
  ];
  const keyed = (t: number) => {
    if (t <= fr[1]) return A.hipR * Math.sqrt(Math.max(0, 1 - Math.pow(1 - t / fr[1], 2)));
    for (let i = 1; i < keys.length; i++)
      if (t <= keys[i][0]) {
        const [t0, r0] = keys[i - 1];
        const [t1, r1] = keys[i];
        return lerp(r0, r1, ss(0, 1, (t - t0) / (t1 - t0)));
      }
    return A.neckR;
  };
  const parts: Part[] = [];
  parts.push(
    tube({
      pts: torsoPts,
      bones: [bi('Hips'), bi('Hips'), bi('Spine1'), bi('Spine2'), bi('Chest'), bi('Neck')],
      radius: keyed,
      sx: A.bodySX,
      sy: (t) => A.bodySY * (1 + 0.14 * ss(fr[3], fr[4], t) * (1 - ss(fr[4], fr[5], t))),
      dy: (t) => -0.22 * A.chestR * ss(fr[3], fr[4], t) * (1 - ss(fr[4], fr[5] + 0.05, t)) + 0.12 * A.waistR * Math.exp(-Math.pow((t - fr[3]) / 0.12, 2)),
      radial,
      rings: hi ? 44 : 26,
      region: 'torso',
      fur: (t, a) => A.fur.body * (1 + 0.15 * Math.cos(a) * -1) + (A.fur.ruff - A.fur.body) * ss(fr[4] - 0.05, fr[5], t),
    }),
  );
  for (const [s, k] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    const fPaw = v3(s * J[`Paw_${k}`].x, A.pawR * 0.62, J[`Paw_${k}`].z + A.pawR * 0.55);
    parts.push(
      tube({
        pts: [J[`UpperArm_${k}`].clone().add(v3(-s * 0.004, A.chestR * 0.4, 0.004)), J[`UpperArm_${k}`], J[`ForeArm_${k}`], J[`Paw_${k}`], fPaw],
        bones: [bi(`UpperArm_${k}`), bi(`UpperArm_${k}`), bi(`ForeArm_${k}`), bi(`Paw_${k}`)],
        radius: (t) => A.legR * lerp(2.0, 0.92, ss(0, 0.75, t)) * (1 + 0.25 * Math.exp(-Math.pow((t - 0.5) / 0.08, 2))),
        sx: 0.92,
        radial: hi ? 14 : 10,
        rings: hi ? 18 : 10,
        region: k === 'L' ? 'FL' : 'FR',
        fur: () => A.fur.legs,
      }),
      blob(fPaw, v3(A.pawR * 0.95, A.pawR * 0.6, A.pawR * 1.2), bi(`Paw_${k}`), k === 'L' ? 'FL' : 'FR', A.fur.legs * 0.6),
    );
    const hPaw = v3(J[`Foot_${k}`].x, A.pawR * 0.62, J[`Foot_${k}`].z + A.pawR * 1.6);
    parts.push(
      tube({
        pts: [J[`Thigh_${k}`].clone().add(v3(-s * 0.014, A.hipR * 0.55, 0.006)), J[`Thigh_${k}`], J[`Shin_${k}`], J[`Foot_${k}`], hPaw],
        bones: [bi(`Thigh_${k}`), bi(`Thigh_${k}`), bi(`Shin_${k}`), bi(`Foot_${k}`)],
        radius: (t) => (t < 0.55 ? lerp(A.thighR * 1.15, A.thighR * 0.6, ss(0.05, 0.55, t)) : lerp(A.thighR * 0.62, A.legR * 0.95, ss(0.55, 0.78, t))),
        sx: 0.8,
        radial: hi ? 14 : 10,
        rings: hi ? 20 : 12,
        region: k === 'L' ? 'HL' : 'HR',
        fur: (t) => A.fur.legs * (1 + 0.6 * (1 - ss(0.2, 0.6, t))),
      }),
      blob(hPaw, v3(A.pawR * 0.92, A.pawR * 0.58, A.pawR * 1.25), bi(`Foot_${k}`), k === 'L' ? 'HL' : 'HR', A.fur.legs * 0.6),
    );
  }
  const tailPts = [J.Tail1.clone().add(v3(0, 0.004, A.hipR * 0.7)), ...Array.from({ length: TAIL_BONES }, (_, i) => J[`Tail${i + 1}`])];
  const last = J[`Tail${TAIL_BONES}`];
  tailPts.push(last.clone().add(last.clone().sub(J[`Tail${TAIL_BONES - 1}`])));
  parts.push(
    tube({
      pts: tailPts,
      bones: [bi('Tail1'), ...Array.from({ length: TAIL_BONES }, (_, i) => bi(`Tail${i + 1}`))],
      radius: (t) => lerp(A.tailR0, A.tailR1, t) * (t > 0.92 ? Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.92) / 0.08, 2))) : 1) * (t < 0.06 ? 1.25 : 1),
      sx: 1,
      radial: hi ? 14 : 10,
      rings: hi ? 36 : 20,
      region: 'tail',
      fur: (t) => A.fur.tail * (0.65 + 0.35 * ss(0, 0.4, t)),
    }),
  );
  const bodyGeo = mergeGeometries(parts.map((p) => p.geo))!;
  bodyGeo.computeVertexNormals();

  const root = new THREE.Group();
  root.name = `Cat_${id}`;
  const body = new THREE.SkinnedMesh(bodyGeo, mats.fur);
  body.name = 'Body';
  body.castShadow = true;
  body.frustumCulled = false;
  body.add(bones.Root);
  root.add(body);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);
  body.bind(skeleton);

  // ── head (rigid on Head bone) ──
  const headGeo = headGeometry(A, hi ? 48 : 28, hi ? 32 : 20);
  const headMesh = new THREE.Mesh(headGeo, mats.head);
  headMesh.name = 'HeadMesh';
  headMesh.castShadow = true;
  bones.Head.add(headMesh);

  // eyes
  for (const [s, k] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    const eb = bones[`Eye_${k}`];
    const eye = new THREE.Mesh(new THREE.SphereGeometry(A.eyeR, 28, 18), mats.eye);
    eye.rotation.y = s * 0.16; // slight outward gaze
    eye.name = `EyeMesh_${k}`;
    eb.add(eye);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(A.eyeR * 0.93, A.eyeR * 0.14, 8, 32), mats.dark);
    lid.position.z = A.eyeR * 0.38;
    lid.rotation.y = s * 0.16;
    lid.scale.set(1.04, 0.86, 1);
    eb.add(lid);
  }
  // nose + mouth line
  const nd = N(0, -0.16, 1);
  const np = head(nd);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mats.nose);
  nose.scale.set(A.headW * 0.12, A.headW * 0.075, A.headW * 0.07);
  nose.position.copy(np).add(v3(0, A.headW * 0.02, -A.headW * 0.02));
  bones.Head.add(nose);
  const mouthTop = head(N(0, -0.36, 0.95));
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    np.clone().add(v3(0, -A.headW * 0.09, 0)),
    mouthTop,
    mouthTop,
    mouthTop.clone().add(v3(A.headW * 0.13, -A.headW * 0.07, -A.headW * 0.05)),
    mouthTop,
    mouthTop.clone().add(v3(-A.headW * 0.13, -A.headW * 0.07, -A.headW * 0.05)),
  ]);
  bones.Head.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: '#120c0a' })));

  // whiskers
  const wp: THREE.Vector3[] = [];
  for (const s of [1, -1]) {
    const base = head(N(s * 0.3, -0.34, 0.9));
    for (let i = 0; i < 6; i++) {
      const len = A.headW * (1.05 + (i % 3) * 0.22);
      const ang = -0.25 + i * 0.1;
      let prev = base.clone().add(v3(0, (i - 2.5) * A.headW * 0.035, 0));
      for (let k = 1; k <= 5; k++) {
        const t = k / 5;
        const p = base.clone().add(v3(s * len * t, (i - 2.5) * A.headW * 0.035 + len * t * ang - len * t * t * 0.18, -len * t * 0.45));
        wp.push(prev, p);
        prev = p;
      }
    }
  }
  bones.Head.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wp), mats.whisker));

  // ears
  for (const [s, k] of [
    [1, 'L'],
    [-1, 'R'],
  ] as const) {
    const eb = bones[`Ear_${k}`];
    const ear = new THREE.Group();
    ear.rotation.set(-0.12, s * 0.35, -s * A.earTilt);
    eb.add(ear);
    ear.add(new THREE.Mesh(earGeometry(A.earW, A.earH), mats.earOuter));
    const inner = new THREE.Mesh(earGeometry(A.earW * 0.72, A.earH * 0.8, true), mats.earInner);
    inner.position.set(0, A.earH * 0.06, 0.0032);
    ear.add(inner);
    // inner furnishings (light hairs)
    const hairs = A.earTuft > 0 ? 12 : 5;
    for (let i = 0; i < hairs; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.0009, A.earH * (A.earTuft > 0 ? 0.85 : 0.4) * (0.7 + (i % 3) * 0.15), 3), mats.hair);
      c.position.set((i / (hairs - 1) - 0.5) * A.earW * 0.45, A.earH * (0.2 + (i % 2) * 0.08), 0.006);
      c.rotation.z = -(i / (hairs - 1) - 0.5) * 0.7;
      c.rotation.x = 0.25;
      ear.add(c);
    }
    // lynx tufts (Skaza)
    if (A.earTuft > 0)
      for (let i = 0; i < 4; i++) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.0016, A.earTuft * (1 - i * 0.12), 4), mats.tuft);
        c.position.set((i - 1.5) * 0.0012, A.earH * 0.97 + A.earTuft * 0.42, 0.001);
        c.rotation.z = (i - 1.5) * 0.12;
        ear.add(c);
      }
  }

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return { root, bones, body, head: headMesh, bodyGeo, headGeo, skeleton };
}

// ── rig validation (procedural + GLB) ───────────────────────
export interface RigReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  info: string[];
}

export function validateRig(root: THREE.Object3D, id: CharacterId): RigReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const info: string[] = [];
  const get = (n: string) => root.getObjectByName(n);
  for (const [name, parent] of RIG_SPEC) {
    const o = get(name);
    if (!o) {
      errors.push(`Brak kości ${name}`);
      continue;
    }
    if (parent && o.parent?.name !== parent) errors.push(`${name}: rodzic „${o.parent?.name}” ≠ „${parent}”`);
  }
  if (errors.length) return { ok: false, errors, warnings, info };

  root.updateMatrixWorld(true);
  const q = new THREE.Quaternion();
  const rootQ = get('Root')!.getWorldQuaternion(new THREE.Quaternion()).invert();
  for (const [name] of RIG_SPEC) {
    get(name)!.getWorldQuaternion(q);
    const ang = (q.premultiply(rootQ).angleTo(new THREE.Quaternion()) * 180) / Math.PI;
    if (ang > 15) warnings.push(`${name}: osie kości obrócone o ${ang.toFixed(0)}° względem świata — wymaga retargetu`);
  }
  const W = (n: string) => get(n)!.getWorldPosition(new THREE.Vector3());
  const J = jointPositions(ANATOMY[id]);
  const measures: [string, (P: (n: string) => THREE.Vector3) => number][] = [
    ['tułów', (P) => P('Hips').distanceTo(P('Chest'))],
    ['łapa przednia', (P) => P('UpperArm_L').distanceTo(P('ForeArm_L')) + P('ForeArm_L').distanceTo(P('Paw_L'))],
    ['łapa tylna', (P) => P('Thigh_L').distanceTo(P('Shin_L')) + P('Shin_L').distanceTo(P('Foot_L'))],
    ['szyja', (P) => P('Neck').distanceTo(P('Head'))],
    ['rozstaw uszu', (P) => P('Ear_L').distanceTo(P('Ear_R'))],
    ['rozstaw oczu', (P) => P('Eye_L').distanceTo(P('Eye_R'))],
    ['ogon', (P) => Array.from({ length: TAIL_BONES - 1 }, (_, i) => P(`Tail${i + 1}`).distanceTo(P(`Tail${i + 2}`))).reduce((a, b) => a + b, 0)],
  ];
  const ref = (n: string) => J[n];
  const scale = measures[0][1](W) / measures[0][1](ref);
  info.push(`Skala względem specyfikacji: ×${scale.toFixed(2)}`);
  for (const [label, f] of measures.slice(1)) {
    const dev = f(W) / measures[0][1](W) / (f(ref) / measures[0][1](ref)) - 1;
    if (Math.abs(dev) > 0.25) warnings.push(`Proporcja „${label}/tułów” odbiega o ${(dev * 100).toFixed(0)}%`);
  }
  info.push(`Kości: ${RIG_SPEC.length}/${RIG_SPEC.length}, hierarchia zgodna`);
  return { ok: true, errors, warnings, info };
}
