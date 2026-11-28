import * as THREE from 'three';
import { ANATOMY } from '../../data/anatomy';
import type { CharacterId } from '../../data/types';
import { headShape } from './rig';

// ─────────────────────────────────────────────────────────────
//  Dodatki — WYŁĄCZNIE ekran wyboru kota (nigdy w świecie 3D).
//  Hania: mikrodiadem (szczotkowane złoto + drobne cyrkonie).
//  Skaza: mała muszka z jedwabiu w odcieniu futra.
//  Mocowane do kości (Head / Neck), więc podążają za ruchem.
// ─────────────────────────────────────────────────────────────

const gold = new THREE.MeshPhysicalMaterial({ color: '#d7b25a', metalness: 1, roughness: 0.22, clearcoat: 0.6 });
const gem = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0, transmission: 0.6, ior: 2.4, thickness: 0.002, clearcoat: 1 });
const silk = new THREE.MeshPhysicalMaterial({ color: '#3a2a22', roughness: 0.38, sheen: 1, sheenColor: new THREE.Color('#9c7a5c'), sheenRoughness: 0.3 });

export function makeAccessory(id: CharacterId, bones: Record<string, THREE.Object3D>): THREE.Object3D | null {
  const A = ANATOMY[id];
  if (id === 'hania') {
    // thin band following the skull curve between the ears, tiny peaks + 3 stones
    const shape = headShape(A);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = -0.42 + (i / 24) * 0.84;
      const d = new THREE.Vector3(Math.sin(a) * 0.95, 0.86, 0.32).normalize();
      pts.push(shape(d).multiplyScalar(1.03));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0011, 6), gold));
    for (let i = 0; i < 7; i++) {
      const t = 0.14 + (i / 6) * 0.72;
      const p = curve.getPointAt(t);
      const h = (i === 3 ? 0.0085 : i % 2 ? 0.004 : 0.0058) * (A.headW / 0.04);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.0012, h, 4), gold);
      spike.position.copy(p).add(new THREE.Vector3(0, h / 2, 0.0005));
      g.add(spike);
      if (i % 3 === 0) {
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(i === 3 ? 0.0019 : 0.0012), gem);
        s.position.copy(p).add(new THREE.Vector3(0, h + 0.001, 0.0008));
        g.add(s);
      }
    }
    g.name = 'Accessory_Tiara';
    bones.Head?.add(g);
    return g;
  }
  // Skaza: bow tie under the chin, sitting on the ruff, slightly tilted (character)
  const g = new THREE.Group();
  const wing = new THREE.SphereGeometry(1, 16, 10);
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(wing, silk);
    w.scale.set(0.011, 0.0075, 0.0035);
    w.position.set(s * 0.0095, 0, 0);
    w.rotation.z = s * 0.18;
    g.add(w);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 8), silk);
  knot.scale.set(1, 1.1, 0.9);
  g.add(knot);
  g.position.set(0, -A.neckR * 0.2, A.neckR + A.fur.ruff * 0.75);
  g.rotation.set(-0.35, 0, 0.12);
  g.name = 'Accessory_BowTie';
  bones.Neck?.add(g);
  return g;
}
