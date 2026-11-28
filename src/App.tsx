import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from './state/store';
import { Experience } from './three/Experience';
import { CharacterSelect } from './ui/CharacterSelect';
import { useCurtain } from './ui/curtain';
import { IntroOverlay } from './ui/IntroOverlay';
import { WorldHUD } from './ui/WorldHUD';

export default function App() {
  const stage = useStore((s) => s.stage);
  const curtain = useCurtain((s) => s.on);
  return (
    <>
      <Experience />
      {stage !== 'world' && (
        <div className="brand" aria-hidden>
          <span className="brand__mark">DRAPAKI</span>
          <span className="brand__sub">Cat Architecture Studio</span>
        </div>
      )}
      <AnimatePresence>{stage === 'intro' && <IntroOverlay key="intro" />}</AnimatePresence>
      {stage === 'select' && <CharacterSelect />}
      {stage === 'world' && <WorldHUD />}
      <AnimatePresence>
        {curtain && <motion.div key="curtain" className="curtain" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 1.1 } }} transition={{ duration: 0.6 }} />}
      </AnimatePresence>
    </>
  );
}
