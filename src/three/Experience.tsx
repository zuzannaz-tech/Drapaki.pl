import { Suspense, lazy, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { AdaptiveDpr, Preload } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { IntroScene } from './intro/IntroScene';

const WorldScene = lazy(() => import('./world/WorldScene').then((m) => ({ default: m.WorldScene })));
const Effects = lazy(() => import('./Effects'));

export function Experience() {
  const stage = useStore((s) => s.stage);
  const quality = useStore((s) => s.quality);
  const setRevealed = useStore((s) => s.setIntroRevealed);
  // pause the heavy world loop while the proposals gallery renders its own previews
  const paused = useStore((s) => s.stage === 'world' && (s.panel === 'proposals' || s.panel === 'collection'));
  const hq = quality === 'high';
  const onReveal = useCallback(() => setRevealed(true), [setRevealed]);

  return (
    <Canvas
      className="experience"
      frameloop={paused ? 'never' : 'always'}
      shadows={hq ? 'soft' : false}
      dpr={hq ? [1, 1.75] : [0.8, 1.25]}
      gl={{ antialias: !hq, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      camera={{ fov: 42, near: 0.02, far: 60, position: [0.2, 1, 0.3] }}
    >
      <Suspense fallback={null}>
        {stage === 'world' ? <WorldScene /> : <IntroScene onReveal={onReveal} />}
        {hq && <Effects />}
        <Preload all />
      </Suspense>
      <AdaptiveDpr pixelated={false} />
    </Canvas>
  );
}
