import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useStore } from './state/store';
import { useCurtain } from './ui/curtain';
import { IntroOverlay } from './ui/IntroOverlay';
import { FilmIntro } from './ui/FilmIntro';

const loadExperience = () => import('./three/Experience');
const GuideChoice = lazy(() => import('./ui/GuideChoice').then((m) => ({ default: m.GuideChoice })));
const CharacterSelect = lazy(() => import('./ui/CharacterSelect').then((m) => ({ default: m.CharacterSelect })));
const WorldHUD = lazy(() => import('./ui/WorldHUD').then((m) => ({ default: m.WorldHUD })));
const Experience = lazy(() => loadExperience().then((m) => ({ default: m.Experience })));

const CatStudio = lazy(() => import('./ui/CatStudio').then((m) => ({ default: m.CatStudio })));
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function NoWebGL() {
  return (
    <div className="nogl">
      <span className="brand__mark">DRAPAKI</span>
      <h1>Świat Hani i Skazy potrzebuje grafiki 3D.</h1>
      <p>Ta przeglądarka lub urządzenie nie obsługuje WebGL, więc nie możemy wyświetlić przestrzeni 3D. Otwórz stronę w aktualnym Chrome, Safari lub Firefox albo włącz akcelerację sprzętową.</p>
    </div>
  );
}

const isStudio = () => location.hash === '#studio' || new URLSearchParams(location.search).has('studio');

export default function App() {
  const [studio, setStudio] = useState(isStudio);
  useEffect(() => {
    const f = () => setStudio(isStudio());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  if (!hasWebGL()) return <NoWebGL />;
  if (studio)
    return (
      <Suspense fallback={null}>
        <CatStudio />
      </Suspense>
    );
  return (
    <MotionConfig reducedMotion="user">
      <MainApp />
    </MotionConfig>
  );
}

function MainApp() {
  const stage = useStore((s) => s.stage);
  const setRevealed = useStore((s) => s.setIntroRevealed);
  const revealed = useStore((s) => s.introRevealed);
  // onIntroComplete: hook for stage 2 (cats appear on the pedestals); prefetch the 3D scene now
  const onIntroComplete = () => {
    setRevealed(true);
    import('./ui/GuideChoice');
    import('./three/pedestal/PedestalScene');
  };
  const curtain = useCurtain((s) => s.on);
  return (
    <>
      {stage === 'intro' ? (
        <FilmIntro onIntroComplete={onIntroComplete}>
          {revealed && (
            <Suspense fallback={null}>
              <GuideChoice />
            </Suspense>
          )}
        </FilmIntro>
      ) : (
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
      )}
      {stage === 'select' && (
        <div className="brand" aria-hidden>
          <span className="brand__mark">DRAPAKI</span>
          <span className="brand__sub">Cat Architecture Studio</span>
        </div>
      )}
      <AnimatePresence>{stage === 'intro' && <IntroOverlay key="intro" />}</AnimatePresence>
      <Suspense fallback={null}>
        {stage === 'select' && <CharacterSelect />}
        {stage === 'world' && <WorldHUD />}
      </Suspense>
      <AnimatePresence>
        {curtain && <motion.div key="curtain" className="curtain" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 1.1 } }} transition={{ duration: 0.6 }} />}
      </AnimatePresence>
    </>
  );
}
