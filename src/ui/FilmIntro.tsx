import { useEffect, useRef, useState } from 'react';
import { INTRO_CLIPS } from '../data/introManifest';

// ─────────────────────────────────────────────────────────────
//  Sekwencyjny odtwarzacz intro (dwa elementy <video> na zmianę):
//  aktywny gra, drugi ma już załadowany następny klip. Przejścia
//  zgodnie z manifestem (cięcie / przenikanie / korekta kadru).
//  Po ostatnim klipie ostatnia klatka zostaje — onIntroComplete().
// ─────────────────────────────────────────────────────────────

export const filmCtl = {
  skip: () => {},
  replay: () => {},
};

const base = import.meta.env.BASE_URL;
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function onFirstFrame(v: HTMLVideoElement, cb: () => void) {
  let fired = false;
  const once = () => {
    if (fired) return;
    fired = true;
    cb();
  };
  const rvfc = (v as HTMLVideoElement & { requestVideoFrameCallback?: (f: () => void) => number }).requestVideoFrameCallback;
  if (rvfc) rvfc.call(v, once);
  // fallback (and safety net if the hidden element gets no frame callback)
  v.addEventListener('playing', () => requestAnimationFrame(() => requestAnimationFrame(once)), { once: true });
}

export function FilmIntro({ onIntroComplete, children }: { onIntroComplete: () => void; children?: React.ReactNode }) {
  const slots = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const vids = [useRef<HTMLVideoElement>(null), useRef<HTMLVideoElement>(null)];
  const [blocked, setBlocked] = useState(false);
  const st = useRef({ idx: 0, slot: 0, switching: false, done: false, raf: 0, run: 0 });
  const completeRef = useRef(onIntroComplete);
  completeRef.current = onIntroComplete;

  useEffect(() => {
    const S = st.current;
    const el = (i: number) => vids[i].current!;
    const box = (i: number) => slots[i].current!;

    const load = (i: number, clipIdx: number) => {
      const v = el(i);
      const c = INTRO_CLIPS[clipIdx];
      if (!c) return;
      v.dataset.aspect = c.aspect;
      v.dataset.clip = c.id;
      v.src = base + c.src;
      v.load();
    };
    const play = (v: HTMLVideoElement) =>
      v.play().then(
        () => setBlocked(false),
        (e: DOMException) => e?.name === 'NotAllowedError' && setBlocked(true),
      );
    const show = (i: number, opacity: number, ms = 0) => {
      const b = box(i);
      b.style.transition = ms ? `opacity ${ms}ms ease-in-out` : 'none';
      b.style.opacity = String(opacity);
    };
    const front = (i: number) => {
      box(i).style.zIndex = '2';
      box(1 - i).style.zIndex = '1';
    };
    const complete = () => {
      if (S.done) return;
      S.done = true;
      // free the idle decoder; the active element keeps showing the final frame
      const idle = el(1 - S.slot);
      idle.pause();
      idle.removeAttribute('src');
      idle.load();
      completeRef.current();
    };

    const advance = () => {
      if (S.switching || S.done) return;
      const nextIdx = S.idx + 1;
      const clip = INTRO_CLIPS[nextIdx];
      if (!clip) return; // last clip: wait for 'ended'
      S.switching = true;
      const run = S.run;
      const ni = 1 - S.slot;
      const nb = box(ni);
      const nv = el(ni);
      const m = clip.transitionIn.match;
      nb.style.transition = 'none';
      nb.style.transform = m ? `translate(${m.x}%, ${m.y}%) scale(${m.scale})` : 'none';
      nv.currentTime = 0;
      onFirstFrame(nv, () => {
        if (run !== S.run) return;
        const old = S.slot;
        front(ni);
        const fade = clip.transitionIn.type === 'fade' ? (clip.transitionIn.duration ?? 0.8) * 1000 : 0;
        show(ni, 0);
        requestAnimationFrame(() => {
          show(ni, 1, fade);
          if (m) {
            nb.style.transition = `transform ${m.settle * 1000}ms cubic-bezier(.33,0,.2,1)${fade ? `, opacity ${fade}ms ease-in-out` : ''}`;
            nb.style.transform = 'none';
          }
        });
        S.idx = nextIdx;
        S.slot = ni;
        setTimeout(() => {
          if (run !== S.run) return;
          const ov = el(old);
          ov.pause();
          show(old, 0);
          load(old, nextIdx + 1); // preload the clip after next
          S.switching = false;
        }, fade + 60);
      });
      play(nv);
    };

    const tick = () => {
      const v = el(S.slot);
      const next = INTRO_CLIPS[S.idx + 1];
      if (!S.done && v.duration && !S.switching && next) {
        const lead = next.transitionIn.type === 'fade' ? next.transitionIn.duration ?? 0.8 : 0;
        if (lead && v.duration - v.currentTime <= lead) advance();
      }
      S.raf = requestAnimationFrame(tick);
    };

    const onEnded = (e: Event) => {
      if (e.target !== el(S.slot)) return;
      if (S.idx === INTRO_CLIPS.length - 1) complete(); // last frame stays on screen
      else advance();
    };
    const onError = (e: Event) => {
      const v = e.target as HTMLVideoElement;
      console.warn('[FilmIntro] nie można odtworzyć', v.dataset.clip);
      if (v === el(S.slot)) {
        if (S.idx === INTRO_CLIPS.length - 1) complete();
        else advance();
      } else if (S.switching) {
        // next clip failed: skip it and try the one after
        S.switching = false;
        S.idx += 1;
        load(1 - S.slot, S.idx + 1);
        if (S.idx >= INTRO_CLIPS.length - 1) complete();
      }
    };
    vids.forEach((r) => {
      r.current!.addEventListener('ended', onEnded);
      r.current!.addEventListener('error', onError);
    });

    const start = () => {
      S.run++;
      S.idx = 0;
      S.slot = 0;
      S.done = false;
      S.switching = false;
      [0, 1].forEach((i) => {
        box(i).style.transform = 'none';
        el(i).pause();
      });
      load(0, 0);
      load(1, 1);
      front(0);
      show(0, 1);
      show(1, 0);
      play(el(0));
    };

    /** jump to the final frame of the last clip */
    const toEnd = () => {
      S.run++;
      const last = INTRO_CLIPS.length - 1;
      const i = S.slot;
      const v = el(i);
      el(1 - i).pause();
      show(1 - i, 0);
      box(i).style.transition = 'none';
      box(i).style.transform = 'none';
      front(i);
      show(i, 1);
      S.idx = last;
      S.switching = false;
      const seek = () => {
        v.pause();
        v.currentTime = Math.max(0, v.duration - 0.05);
        v.addEventListener('seeked', complete, { once: true });
      };
      if (v.dataset.clip === INTRO_CLIPS[last].id && v.readyState >= 1) seek();
      else {
        load(i, last);
        v.addEventListener('loadedmetadata', seek, { once: true });
      }
    };

    filmCtl.skip = toEnd;
    filmCtl.replay = start;
    S.raf = requestAnimationFrame(tick);
    if (reduced()) toEnd();
    else start();

    return () => {
      cancelAnimationFrame(S.raf);
      S.run++;
      vids.forEach((r) => {
        r.current?.removeEventListener('ended', onEnded);
        r.current?.removeEventListener('error', onError);
        r.current?.pause();
      });
      filmCtl.skip = () => {};
      filmCtl.replay = () => {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="film">
      <div className="film__stage" id="film-stage">
        {[0, 1].map((i) => (
          <div key={i} className="film__slot" ref={slots[i]}>
            <video ref={vids[i]} muted playsInline preload="auto" disablePictureInPicture disableRemotePlayback aria-hidden="true" />
          </div>
        ))}
        {children}
      </div>
      {blocked && (
        <button className="film__play" onClick={() => vids.forEach((r, i) => i === st.current.slot && r.current?.play().then(() => setBlocked(false)))} aria-label="Odtwórz intro">
          ▶
        </button>
      )}
    </div>
  );
}
