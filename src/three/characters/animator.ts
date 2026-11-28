import * as THREE from 'three';
import { ANATOMY, TAIL_BONES } from '../../data/anatomy';
import type { CharacterDef } from '../../data/characters';
import type { CatRuntime } from '../world/runtime';

// ─────────────────────────────────────────────────────────────
//  Animator kości — steruje szkieletem RIG_SPEC po nazwach,
//  jako przyrost względem pozy spoczynkowej (działa identycznie
//  dla modelu proceduralnego i dla GLB zgodnego ze specyfikacją).
//  Styl ruchu pochodzi z def.personality.gait.
// ─────────────────────────────────────────────────────────────

export function createAnimator(bones: Record<string, THREE.Object3D>, def: CharacterDef) {
  const A = ANATOMY[def.id];
  const G = def.personality.gait;
  const rest: Record<string, { q: THREE.Quaternion; p: THREE.Vector3; s: THREE.Vector3 }> = {};
  for (const [k, b] of Object.entries(bones)) rest[k] = { q: b.quaternion.clone(), p: b.position.clone(), s: b.scale.clone() };
  const e = new THREE.Euler();
  const dq = new THREE.Quaternion();
  const set = (n: string, x: number, y = 0, z = 0) => {
    const b = bones[n];
    if (!b) return;
    e.set(x, y, z, 'XYZ');
    b.quaternion.copy(rest[n].q).multiply(dq.setFromEuler(e));
  };
  const sm = { sit: 0, sniff: 0, peek: 0, pitch: 0, crouch: 0, stretch: 0, move: 0 };
  const tail = Array.from({ length: TAIL_BONES }, () => ({ x: 0, y: 0 }));
  let phase = 0;
  let lastYaw = 0;
  let yawVel = 0;
  let blinkT = 0;
  let nextBlink = 2;
  let twitch = 0;

  return function update(rt: CatRuntime, dt: number, t: number) {
    const k = 1 - Math.exp(-dt * 9);
    const sp = rt.speed;
    const run = rt.anim === 'run';
    const moving = sp > 0.05;
    const stride = A.shoulderH * (run ? 2.6 : 1.7) / G.cadence;
    phase += (dt * sp * Math.PI * 2) / stride;
    const amp = moving ? Math.min(run ? 0.75 : 0.55, 0.22 + sp * 0.16) : 0;

    const tgt = (n: keyof typeof sm, v: number) => (sm[n] += (v - sm[n]) * k);
    tgt('sit', rt.anim === 'sit' ? 1 : 0);
    tgt('sniff', rt.anim === 'sniff' ? 1 : 0);
    tgt('peek', rt.anim === 'peek' ? 1 : 0);
    tgt('stretch', rt.anim === 'stretch' ? 1 : 0);
    tgt('move', moving ? 1 : 0);
    let jp = 0;
    let jc = 0;
    if (rt.anim === 'jump') {
      const j = rt.jumpT;
      jp = j < 0.15 ? 0.12 : j < 0.55 ? -0.4 : 0.3;
      jc = j < 0.15 ? 1 : j > 0.9 ? 0.7 : 0;
    }
    tgt('pitch', jp);
    tgt('crouch', jc);

    // ── body ──
    const bob = moving ? Math.abs(Math.sin(phase)) * 0.004 * G.bounce * (run ? 1.8 : 1) : Math.sin(t * 2.1) * 0.0012;
    const H = bones.Hips;
    if (H) H.position.copy(rest.Hips.p).add(new THREE.Vector3(0, bob - sm.crouch * A.hipH * 0.2 - sm.sit * A.hipH * 0.4 - sm.stretch * A.hipH * 0.05, -sm.sit * 0.025));
    const hipsX = -sm.sit * 0.66 + sm.pitch * 0.5 - sm.stretch * 0.15;
    set('Hips', hipsX, moving ? Math.sin(phase) * 0.05 : 0, moving ? Math.sin(phase) * 0.03 : 0);
    const s1 = sm.pitch * 0.15 + sm.stretch * 0.1;
    const s2 = sm.pitch * 0.1 + sm.stretch * 0.15 + (moving ? Math.sin(phase * 2) * 0.015 : 0);
    const ch = -sm.sit * 0.06 + sm.sniff * 0.1 + sm.stretch * 0.35 + sm.peek * 0.08;
    set('Spine1', s1);
    set('Spine2', s2);
    set('Chest', ch, moving ? -Math.sin(phase) * 0.06 : 0);
    if (bones.Chest) bones.Chest.scale.copy(rest.Chest.s).multiplyScalar(1 + Math.sin(t * 2.1) * 0.012);
    const bodyPitch = hipsX + s1 + s2 + ch;

    // ── head & neck (Hania carries her head high) ──
    const look = !moving && rt.anim === 'idle' ? Math.sin(t * 0.55) * 0.45 + Math.sin(t * 1.6) * 0.12 : 0;
    const carry = -G.headCarry * (1 - sm.sniff) * (1 - sm.peek);
    set('Neck', -bodyPitch * 0.55 + sm.sniff * 0.55 + sm.peek * 0.45 + carry, look * 0.45);
    set('Head', -bodyPitch * 0.45 + sm.sniff * 0.35 + sm.peek * 0.2 + Math.sin(t * 7) * 0.03 * sm.sniff + carry * 0.5, look * 0.6, !moving ? Math.sin(t * 0.4) * 0.05 : 0);

    // ── legs (diagonal gait) ──
    const legs: [string, string, string, boolean, number][] = [
      ['UpperArm_L', 'ForeArm_L', 'Paw_L', true, 0],
      ['UpperArm_R', 'ForeArm_R', 'Paw_R', true, Math.PI],
      ['Thigh_L', 'Shin_L', 'Foot_L', false, Math.PI + (run ? 0.5 : 0)],
      ['Thigh_R', 'Shin_R', 'Foot_R', false, run ? 0.5 : 0],
    ];
    for (const [a, b, c, front, off] of legs) {
      const ph = phase + off;
      const swing = Math.sin(ph) * amp;
      const lift = Math.max(0, -Math.cos(ph)) * amp * 2 * G.stepLift;
      if (front) {
        let x = swing - bodyPitch;
        let fx = lift * 0.9;
        let px = -lift * 0.5;
        if (rt.anim === 'jump') {
          x = rt.jumpT < 0.5 ? -0.9 - bodyPitch : 0.25 - bodyPitch;
          fx = rt.jumpT < 0.5 ? 0.2 : 0.4;
          px = 0;
        }
        x -= sm.stretch * 0.9;
        set(a, x + sm.sit * 0.05);
        set(b, fx + sm.crouch * 0.6 + sm.stretch * 0.3);
        set(c, px - sm.crouch * 0.3);
      } else {
        let x = swing - hipsX * (1 - sm.sit) + sm.sit * (-1.15 - hipsX);
        let sx = lift * 0.9 + sm.sit * 1.9 + sm.crouch * 0.8;
        let fx = -lift * 0.6 - sm.sit * 1.0 - sm.crouch * 0.5;
        if (rt.anim === 'jump' && rt.jumpT > 0.15 && rt.jumpT < 0.6) {
          x = 0.8;
          sx = -0.2;
          fx = 0.3;
        }
        set(a, x);
        set(b, sx);
        set(c, fx);
      }
    }

    // ── tail: follow-through with lag down the chain ──
    let dyaw = rt.yaw - lastYaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    lastYaw = rt.yaw;
    yawVel += (dyaw / Math.max(dt, 1e-3) - yawVel) * Math.min(1, dt * 6);
    const carryT = (moving ? G.tailCarry : G.tailCarry * 0.35) * (1 - sm.sit);
    for (let i = 0; i < TAIL_BONES; i++) {
      const f = i / (TAIL_BONES - 1);
      const swayAmp = moving ? 0.06 + f * 0.1 : 0.03 + f * 0.12;
      const freq = moving ? 2.4 * G.cadence : 1.1;
      let tx = i === 0 ? carryT - sm.sit * 0.7 + (rt.anim === 'jump' ? 0.35 : 0) : (def.id === 'skaza' && moving ? -0.13 : -0.04 + f * 0.05) + sm.sit * 0.05;
      let ty = Math.sin(t * freq - i * 0.5) * swayAmp - yawVel * 0.06 * (1 - f * 0.5) + sm.sit * 0.28;
      if (i === 0 && sm.sit > 0.5) ty += 0.6 * sm.sit;
      const lag = 1 - Math.exp(-dt * (10 - i * 0.9));
      tail[i].x += (tx - tail[i].x) * lag;
      tail[i].y += (ty - tail[i].y) * lag;
      set(`Tail${i + 1}`, tail[i].x, tail[i].y);
    }

    // ── ears, eyes ──
    twitch = Math.max(0, twitch - dt * 6);
    if (Math.random() < dt * 0.25) twitch = 1;
    const earX = sm.sniff * 0.15 - (rt.anim === 'jump' ? 0.35 : 0);
    set('Ear_L', earX, 0, twitch * 0.25);
    set('Ear_R', earX, 0, -twitch * 0.12);
    blinkT += dt;
    let sy = 1;
    if (blinkT > nextBlink) {
      const p = (blinkT - nextBlink) / 0.16;
      sy = p < 1 ? Math.max(0.08, Math.abs(1 - p * 2)) : 1;
      if (p >= 1) {
        blinkT = 0;
        nextBlink = 1.8 + Math.random() * 4;
      }
    }
    for (const n of ['Eye_L', 'Eye_R']) if (bones[n]) bones[n].scale.set(rest[n].s.x, rest[n].s.y * sy, rest[n].s.z);
  };
}
