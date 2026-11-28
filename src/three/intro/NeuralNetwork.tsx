import * as THREE from 'three';
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';

// ─────────────────────────────────────────────────────────────
//  Rozgałęziające się złote struktury inspirowane siecią neuronową.
//  Linie „rosną” (uProgress) i pulsują impulsami światła.
// ─────────────────────────────────────────────────────────────

interface Props {
  radius?: number;
  count?: number;
  progress?: number;
  driver?: { value: number };
  opacity?: number;
  y?: number;
  flat?: boolean;
  seed?: number;
}

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function build(radius: number, count: number, flat: boolean, seed: number) {
  const r = rng(seed);
  const pos: number[] = [];
  const tt: number[] = [];
  const nodes: number[] = [];
  const nodeT: number[] = [];
  const maxDepth = flat ? 26 : 22;

  const grow = (p: THREE.Vector3, dir: THREE.Vector3, step: number, t: number, gen: number) => {
    let cur = p.clone();
    let d = dir.clone();
    for (let i = 0; i < maxDepth - gen * 4; i++) {
      const L = (flat ? 0.32 : 0.22) + r() * 0.28;
      const out = new THREE.Vector3(cur.x, 0, cur.z).normalize();
      d.add(new THREE.Vector3((r() - 0.5) * 0.9, flat ? 0 : (r() - 0.35) * 0.6, (r() - 0.5) * 0.9)).add(out.multiplyScalar(0.35));
      if (!flat) d.y += 0.08;
      d.normalize();
      const nxt = cur.clone().addScaledVector(d, L);
      if (flat) nxt.y = 0;
      if (nxt.length() > radius) break;
      const t1 = t + L / (radius * 1.6);
      pos.push(cur.x, cur.y, cur.z, nxt.x, nxt.y, nxt.z);
      tt.push(t, t1);
      if (r() < 0.22 && gen < 3) {
        nodes.push(nxt.x, nxt.y, nxt.z);
        nodeT.push(t1);
        const nd = d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (r() > 0.5 ? 1 : -1) * (0.5 + r() * 0.6));
        grow(nxt, nd, step + 1, t1, gen + 1);
      }
      cur = nxt;
      t = t1;
    }
  };

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + r() * 0.5;
    const r0 = flat ? 1.7 + r() * 0.4 : 0.9 + r() * 0.6;
    const start = new THREE.Vector3(Math.cos(a) * r0, flat ? 0 : r() * 0.6, Math.sin(a) * r0);
    const dir = new THREE.Vector3(Math.cos(a), flat ? 0 : 0.5, Math.sin(a)).normalize();
    nodes.push(start.x, start.y, start.z);
    nodeT.push(0);
    grow(start, dir, 0, 0, 0);
  }
  return { pos: new Float32Array(pos), tt: new Float32Array(tt), nodes: new Float32Array(nodes), nodeT: new Float32Array(nodeT) };
}

const vert = /* glsl */ `
  attribute float aT;
  varying float vT;
  varying float vDepth;
  uniform float uSize;
  void main() {
    vT = aT;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_PointSize = uSize * (6.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const frag = /* glsl */ `
  varying float vT;
  varying float vDepth;
  uniform float uProgress;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  uniform float uPoints;
  void main() {
    float reveal = smoothstep(uProgress, uProgress - 0.04, vT);
    if (reveal <= 0.001) discard;
    float pulse = pow(max(0.0, sin((vT * 9.0 - uTime * 0.9) * 3.14159)), 18.0);
    float head = smoothstep(0.06, 0.0, abs(uProgress - vT)) * step(uProgress, 1.05);
    float a = uOpacity * (0.35 + pulse * 1.6 + head * 2.0) * reveal;
    if (uPoints > 0.5) {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      if (d > 0.5) discard;
      a *= smoothstep(0.5, 0.0, d) * 1.6;
    }
    a *= clamp(1.4 - vDepth / 22.0, 0.0, 1.0);
    gl_FragColor = vec4(uColor * (1.0 + pulse * 2.5 + head * 3.0), a);
  }
`;

export function NeuralNetwork({ radius = 7, count = 6, progress = 1, driver, opacity = 0.8, y = 0, flat = false, seed = 1337 }: Props) {
  const data = useMemo(() => build(radius, count, flat, seed), [radius, count, flat, seed]);
  const { lineGeo, pointGeo, lineMat, pointMat } = useMemo(() => {
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(data.pos, 3));
    lineGeo.setAttribute('aT', new THREE.BufferAttribute(data.tt, 1));
    const pointGeo = new THREE.BufferGeometry();
    pointGeo.setAttribute('position', new THREE.BufferAttribute(data.nodes, 3));
    pointGeo.setAttribute('aT', new THREE.BufferAttribute(data.nodeT, 1));
    const uniforms = () => ({
      uProgress: { value: progress },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uColor: { value: new THREE.Color('#d6a650') },
      uPoints: { value: 0 },
      uSize: { value: 6 },
    });
    const common = { vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
    const lineMat = new THREE.ShaderMaterial({ ...common, uniforms: uniforms() });
    const pointMat = new THREE.ShaderMaterial({ ...common, uniforms: { ...uniforms(), uPoints: { value: 1 } } });
    return { lineGeo, pointGeo, lineMat, pointMat };
  }, [data]);

  useFrame(({ clock }) => {
    const p = driver ? driver.value : progress;
    for (const m of [lineMat, pointMat]) {
      m.uniforms.uTime.value = clock.elapsedTime;
      m.uniforms.uProgress.value = p * 1.15;
      m.uniforms.uOpacity.value = opacity;
    }
  });

  return (
    <group position={[0, y, 0]}>
      <lineSegments geometry={lineGeo} material={lineMat} frustumCulled={false} />
      <points geometry={pointGeo} material={pointMat} frustumCulled={false} />
    </group>
  );
}
