import * as THREE from 'three';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../../state/store';
import type { Poi } from './navigation';
import { camCtl, catRt, keys } from './runtime';

// ─────────────────────────────────────────────────────────────
//  Kamera „GTA”: widok z góry pod kątem, płynne śledzenie kota,
//  obrót (przeciąganie / Q-E), przybliżanie (kółko / pinch / Z-X),
//  automatyczne skupienie na punktach zainteresowania.
// ─────────────────────────────────────────────────────────────

export function FollowCamera({ pois }: { pois: Poi[] }) {
  const { camera, gl } = useThree();
  const target = useRef(new THREE.Vector3(0, 0.4, 1.5));
  const want = useRef(new THREE.Vector3());

  useEffect(() => {
    const el = gl.domElement;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let startX = 0;
    let startY = 0;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch = 0;

    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      lastX = startX = e.clientX;
      lastY = startY = e.clientY;
      dragging = false;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) camCtl.targetDist = THREE.MathUtils.clamp(camCtl.targetDist * (pinch / d), 1.1, 10);
        pinch = d;
        return;
      }
      if (!dragging && Math.hypot(e.clientX - startX, e.clientY - startY) > 6) dragging = true;
      if (dragging) {
        camCtl.yaw -= (e.clientX - lastX) * 0.0065;
        camCtl.pitch = THREE.MathUtils.clamp(camCtl.pitch + (e.clientY - lastY) * 0.004, 0.25, 1.35);
      }
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = 0;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      camCtl.targetDist = THREE.MathUtils.clamp(camCtl.targetDist * (1 + e.deltaY * 0.0012), 1.1, 10);
    };
    const ctx = (e: MouseEvent) => e.preventDefault();
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('contextmenu', ctx);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('contextmenu', ctx);
    };
  }, [gl]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.08);
    if (keys.has('q')) camCtl.yaw += dt * 1.6;
    if (keys.has('e')) camCtl.yaw -= dt * 1.6;
    if (keys.has('z') || keys.has('=') || keys.has('+')) camCtl.targetDist = Math.max(1.1, camCtl.targetDist * (1 - dt * 1.4));
    if (keys.has('x') || keys.has('-')) camCtl.targetDist = Math.min(10, camCtl.targetDist * (1 + dt * 1.4));
    if (camCtl.yawImpulse) {
      camCtl.yaw += camCtl.yawImpulse * dt * 2.2;
    }
    if (camCtl.zoomImpulse) camCtl.targetDist = THREE.MathUtils.clamp(camCtl.targetDist * (1 + camCtl.zoomImpulse * dt * 1.4), 1.1, 10);

    const focusId = useStore.getState().focus;
    const poi = focusId ? pois.find((p) => p.id === focusId) : null;
    let dist = camCtl.targetDist;
    if (poi) {
      // blend between cat and POI so both stay in frame
      want.current.set((poi.x + catRt.pos.x) / 2, Math.max(poi.y, catRt.pos.y) * 0.7 + 0.25, (poi.z + catRt.pos.z) / 2);
      // portrait screens see ~half the horizontal angle: step back so side modules stay in frame (desktop: factor 1)
      const aspect = (camera as THREE.PerspectiveCamera).aspect || 1;
      const fit = aspect < 0.95 ? THREE.MathUtils.clamp(1.05 / aspect, 1, 2.2) : 1;
      dist = Math.min(dist * fit, (poi.camDist + catRt.pos.y * 0.6) * fit);
    } else {
      want.current.set(catRt.pos.x, catRt.pos.y + 0.3, catRt.pos.z);
    }
    target.current.lerp(want.current, 1 - Math.exp(-dt * 3.2));
    camCtl.dist += (dist - camCtl.dist) * (1 - Math.exp(-dt * 2.4));

    const cp = Math.cos(camCtl.pitch);
    camera.position.set(
      target.current.x + Math.sin(camCtl.yaw) * cp * camCtl.dist,
      target.current.y + Math.sin(camCtl.pitch) * camCtl.dist,
      target.current.z + Math.cos(camCtl.yaw) * cp * camCtl.dist,
    );
    camera.lookAt(target.current);
  });

  return null;
}
