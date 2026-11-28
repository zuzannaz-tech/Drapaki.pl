import * as THREE from 'three';
import { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import type { Post, StructureConfig, StructureElement } from '../../data/types';
import { postHeight, resolveSpan, wallZ } from '../../lib/geometry';
import type { StructureMaterials } from '../materials/MaterialLibrary';

// cm → m
export const S = 0.01;
const deg = THREE.MathUtils.degToRad;

type P = { m: StructureMaterials; c: StructureConfig };

// ── helpers ─────────────────────────────────────────────────
function Rod({ from, to, r, material }: { from: THREE.Vector3; to: THREE.Vector3; r: number; material: THREE.Material }) {
  const { pos, quat, len } = useMemo(() => {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const pos = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    return { pos, quat, len };
  }, [from.x, from.y, from.z, to.x, to.y, to.z]);
  return (
    <mesh position={pos} quaternion={quat} material={material} castShadow>
      <cylinderGeometry args={[r, r, len, 10]} />
    </mesh>
  );
}

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ── Base ────────────────────────────────────────────────────
export function Base({ m, c }: P) {
  const { w, d, thickness } = c.base;
  if (c.mount === 'wall-system' && c.posts.length === 0) return null;
  return (
    <group>
      <RoundedBox args={[w * S, thickness * S * 0.8, d * S]} radius={0.012} smoothness={3} position={[0, thickness * S * 0.6, 0]} material={m.wood} castShadow receiveShadow />
      {/* shadow-gap metal plinth */}
      <mesh position={[0, thickness * S * 0.1, 0]} material={m.metal} receiveShadow>
        <boxGeometry args={[w * S - 0.03, thickness * S * 0.2, d * S - 0.03]} />
      </mesh>
    </group>
  );
}

// ── Post ────────────────────────────────────────────────────
export function PostMesh({ p, m, c }: P & { p: Post }) {
  const h = postHeight(p, c) * S;
  const r = (p.diameter / 2) * S;
  const base = c.base.thickness * S;
  const ropeMat = useMemo(() => {
    const mat = m.rope.clone();
    if (mat.map) {
      mat.map = mat.map.clone();
      mat.map.needsUpdate = true;
      mat.map.repeat.set(1, Math.max(1, (h / 0.12) | 0));
    }
    return mat;
  }, [m.rope, h]);
  const climbFrom = base + 0.05;
  const climbTo = p.toCeiling ? h - 0.06 : h - 0.04;
  return (
    <group position={[p.x * S, 0, p.z * S]}>
      {/* foot */}
      <mesh position={[0, base + 0.012, 0]} material={m.metal} castShadow>
        <cylinderGeometry args={[r * 1.8, r * 2.1, 0.024, 32]} />
      </mesh>
      {/* core */}
      <mesh position={[0, h / 2, 0]} material={m.wood} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.96, r * 0.96, h, 24]} />
      </mesh>
      {p.climbable && (
        <mesh position={[0, (climbFrom + climbTo) / 2, 0]} material={ropeMat} castShadow>
          <cylinderGeometry args={[r * 1.04, r * 1.04, climbTo - climbFrom, 28, 1, true]} />
        </mesh>
      )}
      {/* rings */}
      {[climbFrom, climbTo].map((y, i) => (
        <mesh key={i} position={[0, y, 0]} material={m.metal}>
          <cylinderGeometry args={[r * 1.12, r * 1.12, 0.012, 28]} />
        </mesh>
      ))}
      {p.toCeiling ? (
        <group position={[0, h, 0]}>
          <mesh position={[0, -0.012, 0]} material={m.metal}>
            <cylinderGeometry args={[r * 2.6, r * 2.6, 0.02, 32]} />
          </mesh>
          <mesh position={[0, -0.05, 0]} material={m.metal}>
            <cylinderGeometry args={[r * 0.7, r * 1.1, 0.06, 20]} />
          </mesh>
        </group>
      ) : (
        <mesh position={[0, h + 0.01, 0]} material={m.metal} castShadow>
          <sphereGeometry args={[r * 1.05, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      )}
    </group>
  );
}

// ── Platform ────────────────────────────────────────────────
function Platform({ e, m, c }: P & { e: StructureElement }) {
  const post = c.posts.find((p) => p.id === e.postId);
  const y = e.y * S;
  return (
    <group>
      <group position={[e.x * S, y, e.z * S]} rotation={[0, deg(e.rot), 0]}>
        <RoundedBox args={[e.w * S, e.h * S, e.d * S]} radius={0.01} smoothness={3} position={[0, (e.h * S) / 2, 0]} material={m.wood} castShadow receiveShadow />
        <mesh position={[0, e.h * S + 0.003, 0]} material={m.cushion} receiveShadow>
          <boxGeometry args={[e.w * S - 0.05, 0.006, e.d * S - 0.05]} />
        </mesh>
      </group>
      {post && (
        <>
          <Rod from={v3(post.x * S, y - 0.005, post.z * S)} to={v3(e.x * S, y - 0.005, e.z * S)} r={0.008} material={m.metal} />
          <Rod from={v3(post.x * S, y - 0.12, post.z * S)} to={v3(e.x * S * 0.5 + post.x * S * 0.5, y - 0.005, e.z * S * 0.5 + post.z * S * 0.5)} r={0.006} material={m.metal} />
        </>
      )}
    </group>
  );
}

// ── Hammocks ────────────────────────────────────────────────
function sagGeometry(len: number, width: number, sag: number, curlEdges = 0.25) {
  const g = new THREE.PlaneGeometry(len, width, 24, 10);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const u = (2 * x) / len;
    const v = (2 * z) / width;
    const y = -sag * (1 - u * u) + sag * curlEdges * v * v * (1 - u * u * 0.6);
    pos.setY(i, y);
  }
  g.computeVertexNormals();
  return g;
}

function HammockBetween({ e, m, c }: P & { e: StructureElement }) {
  const s = resolveSpan(c, e);
  const geo = useMemo(() => {
    if (!s) return null;
    const len = s.len * S - ((s.a.diameter + s.b.diameter) / 2) * S - 0.04;
    return { g: sagGeometry(len, e.d * S, Math.min(0.14, len * 0.22)), len };
  }, [s?.len, e.d, s?.a.diameter, s?.b.diameter]);
  if (!s || !geo) return null;
  const y = e.y * S;
  const hl = (s.len * S) / 2;
  return (
    <group position={[s.mx * S, y, s.mz * S]} rotation={[0, -s.angle, 0]}>
      <mesh geometry={geo.g} material={m.fabric} castShadow receiveShadow />
      {/* end bars clamped to posts */}
      {[-1, 1].map((k) => (
        <group key={k}>
          <mesh position={[(k * geo.len) / 2, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.metal} castShadow>
            <cylinderGeometry args={[0.007, 0.007, e.d * S + 0.02, 10]} />
          </mesh>
          <mesh position={[k * (hl - 0.01), 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m.metal}>
            <cylinderGeometry args={[0.01, 0.01, hl - geo.len / 2, 10]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function HammockHoop({ e, m, c }: P & { e: StructureElement }) {
  const post = c.posts.find((p) => p.id === e.postId);
  const R = (e.w / 2) * S;
  const y = e.y * S;
  const bowl = useMemo(() => {
    const g = new THREE.SphereGeometry(R, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    g.scale(1, 0.38, 1);
    return g;
  }, [R]);
  const cx = e.x * S;
  const cz = e.z * S;
  const top = y + 0.32;
  return (
    <group>
      <group position={[cx, y, cz]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={m.metal} castShadow>
          <torusGeometry args={[R, 0.008, 10, 48]} />
        </mesh>
        <mesh geometry={bowl} material={m.fabric} castShadow receiveShadow />
      </group>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        return <Rod key={i} from={v3(cx, top, cz)} to={v3(cx + Math.cos(a) * R, y, cz + Math.sin(a) * R)} r={0.003} material={m.metal} />;
      })}
      {post && <Rod from={v3(post.x * S, top, post.z * S)} to={v3(cx, top, cz)} r={0.01} material={m.metal} />}
      {post && <Rod from={v3(post.x * S, top - 0.14, post.z * S)} to={v3((cx + post.x * S) / 2, top, (cz + post.z * S) / 2)} r={0.006} material={m.metal} />}
    </group>
  );
}

function HammockSling({ e, m, c }: P & { e: StructureElement }) {
  const post = c.posts.find((p) => p.id === e.postId);
  const y = e.y * S;
  const w = e.w * S;
  const d = e.d * S;
  const geo = useMemo(() => sagGeometry(w, d, 0.09, 0.4), [w, d]);
  const cx = e.x * S;
  const cz = e.z * S;
  const top = y + 0.28;
  const ang = post ? Math.atan2(cz - post.z * S, cx - post.x * S) : 0;
  return (
    <group>
      <group position={[cx, y, cz]} rotation={[0, -ang + Math.PI / 2, 0]}>
        <mesh geometry={geo} material={m.fabric} castShadow receiveShadow />
        {[-1, 1].map((k) => (
          <mesh key={k} position={[(k * w) / 2, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.metal}>
            <cylinderGeometry args={[0.006, 0.006, d + 0.02, 8]} />
          </mesh>
        ))}
        {[-1, 1].map((kx) =>
          [-1, 1].map((kz) => <Rod key={`${kx}${kz}`} from={v3(0, 0.28, 0)} to={v3((kx * w) / 2, 0, (kz * d) / 2)} r={0.0025} material={m.metal} />),
        )}
      </group>
      {post && <Rod from={v3(post.x * S, top, post.z * S)} to={v3(cx, top, cz)} r={0.011} material={m.metal} />}
    </group>
  );
}

// ── House ───────────────────────────────────────────────────
function House({ e, m }: P & { e: StructureElement }) {
  const w = e.w * S;
  const d = e.d * S;
  const h = e.h * S;
  const t = 0.018;
  const front = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, h);
    s.lineTo(-w / 2, h);
    s.lineTo(-w / 2, 0);
    const r = Math.min(w, h) * 0.24;
    const hole = new THREE.Path();
    hole.absarc(0, h * 0.46, r, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 36 });
    // planar UVs for wood grain
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 2);
    return { g, r };
  }, [w, h]);
  return (
    <group position={[e.x * S, e.y * S, e.z * S]} rotation={[0, deg(e.rot), 0]}>
      {/* floor */}
      <mesh position={[0, t / 2, 0]} material={m.wood} castShadow receiveShadow>
        <boxGeometry args={[w, t, d]} />
      </mesh>
      {/* back */}
      <mesh position={[0, h / 2, -d / 2 + t / 2]} material={m.wood} castShadow receiveShadow>
        <boxGeometry args={[w, h, t]} />
      </mesh>
      {/* sides */}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[(k * (w - t)) / 2, h / 2, 0]} material={m.wood} castShadow receiveShadow>
          <boxGeometry args={[t, h, d]} />
        </mesh>
      ))}
      {/* front with round entry */}
      <mesh geometry={front.g} position={[0, 0, d / 2 - t]} material={m.wood} castShadow receiveShadow />
      {/* brass entry ring */}
      <mesh position={[0, h * 0.46, d / 2 + 0.002]} material={m.metal}>
        <torusGeometry args={[front.r, 0.005, 10, 48]} />
      </mesh>
      {/* roof with overhang */}
      <RoundedBox args={[w + 0.04, 0.022, d + 0.04]} radius={0.008} smoothness={3} position={[0, h + 0.011, 0]} material={m.wood} castShadow receiveShadow />
      <mesh position={[0, h + 0.024, 0]} material={m.cushion} receiveShadow>
        <boxGeometry args={[w - 0.02, 0.008, d - 0.02]} />
      </mesh>
      {/* inner cushion */}
      <RoundedBox args={[w - 0.05, 0.04, d - 0.05]} radius={0.015} smoothness={3} position={[0, t + 0.02, 0]} material={m.cushion} receiveShadow />
      {/* metal plinth line */}
      <mesh position={[0, -0.004, 0]} material={m.metal}>
        <boxGeometry args={[w - 0.02, 0.008, d - 0.02]} />
      </mesh>
    </group>
  );
}

// ── Tunnel ──────────────────────────────────────────────────
function Tunnel({ e, m }: P & { e: StructureElement }) {
  const r = (e.d / 2) * S;
  const L = e.w * S;
  return (
    <group position={[e.x * S, e.y * S + r + 0.01, e.z * S]} rotation={[0, deg(e.rot), 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]} material={m.fabric} castShadow receiveShadow>
        <cylinderGeometry args={[r, r, L, 32, 1, true]} />
      </mesh>
      {[-1, -0.33, 0.33, 1].map((k) => (
        <mesh key={k} position={[(k * L) / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={m.metal} castShadow>
          <torusGeometry args={[r + 0.003, 0.006, 8, 40]} />
        </mesh>
      ))}
    </group>
  );
}

// ── Bridge ──────────────────────────────────────────────────
function Bridge({ e, m, c }: P & { e: StructureElement }) {
  const s = resolveSpan(c, e);
  if (!s) return null;
  const len = s.len * S;
  const n = Math.max(3, Math.floor(len / 0.065));
  const d = e.d * S;
  return (
    <group position={[s.mx * S, e.y * S, s.mz * S]} rotation={[0, -s.angle, 0]}>
      {Array.from({ length: n }).map((_, i) => {
        const x = -len / 2 + ((i + 0.5) / n) * len;
        const sag = -0.03 * (1 - ((2 * x) / len) ** 2);
        return (
          <mesh key={i} position={[x, sag, 0]} material={m.wood} castShadow receiveShadow>
            <boxGeometry args={[0.05, 0.018, d]} />
          </mesh>
        );
      })}
      {[-1, 1].map((k) => (
        <mesh key={k} position={[0, -0.012, (k * d) / 2]} rotation={[0, 0, Math.PI / 2]} material={m.metal}>
          <cylinderGeometry args={[0.004, 0.004, len, 8]} />
        </mesh>
      ))}
    </group>
  );
}

// ── Ladder ──────────────────────────────────────────────────
function Ladder({ e, m }: P & { e: StructureElement }) {
  const h = e.h * S;
  const w = e.w * S;
  const tilt = 0.32;
  const rungs = Math.max(2, Math.floor(h / 0.17));
  return (
    <group position={[e.x * S, e.y * S, e.z * S]} rotation={[0, deg(e.rot), 0]}>
      <group rotation={[-tilt, 0, 0]}>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[(k * w) / 2, h / 2, 0]} material={m.metal} castShadow>
            <cylinderGeometry args={[0.009, 0.009, h, 10]} />
          </mesh>
        ))}
        {Array.from({ length: rungs }).map((_, i) => (
          <mesh key={i} position={[0, ((i + 1) / (rungs + 1)) * h, 0]} material={m.wood} castShadow>
            <boxGeometry args={[w, 0.016, 0.05]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// ── Bed ─────────────────────────────────────────────────────
function Bed({ e, m }: P & { e: StructureElement }) {
  const R = (e.w / 2) * S;
  return (
    <group position={[e.x * S, e.y * S, e.z * S]}>
      <mesh position={[0, 0.02, 0]} material={m.wood} castShadow receiveShadow>
        <cylinderGeometry args={[R, R * 0.96, 0.04, 48]} />
      </mesh>
      <mesh position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.cushion} castShadow receiveShadow>
        <torusGeometry args={[R - 0.05, 0.055, 16, 48]} />
      </mesh>
      <mesh position={[0, 0.055, 0]} material={m.cushion} receiveShadow>
        <cylinderGeometry args={[R - 0.06, R - 0.06, 0.03, 40]} />
      </mesh>
      <mesh position={[0, 0.002, 0]} material={m.metal}>
        <cylinderGeometry args={[R * 0.97, R * 0.97, 0.004, 48]} />
      </mesh>
    </group>
  );
}

// ── Scratcher ───────────────────────────────────────────────
function Scratcher({ e, m }: P & { e: StructureElement }) {
  const h = e.h * S;
  const r = (e.w / 2) * S;
  const rope = useMemo(() => {
    const mat = m.rope.clone();
    if (mat.map) {
      mat.map = mat.map.clone();
      mat.map.needsUpdate = true;
      mat.map.repeat.set(1, Math.max(1, (h / 0.1) | 0));
    }
    return mat;
  }, [m.rope, h]);
  return (
    <group position={[e.x * S, e.y * S, e.z * S]}>
      <mesh position={[0, 0.012, 0]} material={m.wood} castShadow receiveShadow>
        <cylinderGeometry args={[r * 2.4, r * 2.4, 0.024, 32]} />
      </mesh>
      <mesh position={[0, h / 2 + 0.024, 0]} material={rope} castShadow>
        <cylinderGeometry args={[r, r, h, 24]} />
      </mesh>
      <mesh position={[0, h + 0.03, 0]} material={m.metal} castShadow>
        <cylinderGeometry args={[r * 1.15, r * 1.15, 0.012, 24]} />
      </mesh>
    </group>
  );
}

// ── Shelf ───────────────────────────────────────────────────
function Shelf({ e, m, c }: P & { e: StructureElement }) {
  const wz = wallZ(c) * S;
  const d = e.d * S;
  return (
    <group position={[e.x * S, e.y * S, wz + d / 2]}>
      <RoundedBox args={[e.w * S, 0.03, d]} radius={0.008} smoothness={3} position={[0, 0.015, 0]} material={m.wood} castShadow receiveShadow />
      {[-1, 1].map((k) => (
        <group key={k} position={[(k * e.w * S) / 3, 0, -d / 2]}>
          <mesh position={[0, -0.06, 0.004]} material={m.metal}>
            <boxGeometry args={[0.012, 0.12, 0.008]} />
          </mesh>
          <Rod from={v3(0, -0.11, 0.006)} to={v3(0, -0.002, d * 0.7)} r={0.004} material={m.metal} />
        </group>
      ))}
    </group>
  );
}

// ── Arc (bent metal) ────────────────────────────────────────
function Arc({ e, m, c }: P & { e: StructureElement }) {
  const s = resolveSpan(c, e);
  const geo = useMemo(() => {
    if (!s) return null;
    const a = v3(s.a.x * S, e.y * S, s.a.z * S);
    const b = v3(s.b.x * S, e.y * S, s.b.z * S);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const perp = v3(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(0.08);
    const curve = new THREE.CatmullRomCurve3([
      a,
      a.clone().lerp(mid, 0.4).add(v3(0, e.h * S * 0.8, 0)).add(perp),
      mid.clone().add(v3(0, e.h * S, 0)),
      b.clone().lerp(mid, 0.4).add(v3(0, e.h * S * 0.8, 0)).sub(perp),
      b,
    ]);
    return new THREE.TubeGeometry(curve, 80, 0.011, 12, false);
  }, [s?.a.x, s?.a.z, s?.b.x, s?.b.z, e.y, e.h]);
  if (!geo) return null;
  return <mesh geometry={geo} material={m.metal} castShadow />;
}

export function ElementMesh(props: P & { e: StructureElement }) {
  const { e } = props;
  switch (e.type) {
    case 'platform':
      return <Platform {...props} />;
    case 'hammock':
      if (e.variant === 'hoop') return <HammockHoop {...props} />;
      if (e.variant === 'sling') return <HammockSling {...props} />;
      return <HammockBetween {...props} />;
    case 'house':
      return <House {...props} />;
    case 'tunnel':
      return <Tunnel {...props} />;
    case 'bridge':
      return <Bridge {...props} />;
    case 'ladder':
      return <Ladder {...props} />;
    case 'bed':
      return <Bed {...props} />;
    case 'scratcher':
      return <Scratcher {...props} />;
    case 'shelf':
      return <Shelf {...props} />;
    case 'arc':
      return <Arc {...props} />;
  }
}
