import { useEffect, useRef, useState } from 'react';
import { Crest } from './Waves.jsx';

// Opening curtain: the tide fills the screen while the 3D loads, then lifts away.
// `done` says the hero is ready; `onOpened` fires as the curtain starts to lift.
export default function Loader({ done, onOpened }) {
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState('filling'); // filling -> leaving -> gone
  const doneRef = useRef(done);
  doneRef.current = done;

  useEffect(() => {
    let raf, v = 0;
    const t0 = performance.now();
    let last = t0;
    const tick = (now) => {
      const elapsed = now - t0;
      const dt = Math.min(0.25, (now - last) / 1000); // timed, not per frame, so a slow frame rate cannot stall it
      last = now;
      // hold near the top until the hero is ready (or 8 s have passed), and never finish in under 1.2 s
      const finish = (doneRef.current || elapsed > 8000) && elapsed > 1200;
      v += ((finish ? 100 : 92) - v) * (1 - Math.exp(-dt * (finish ? 8 : 2)));
      if (finish && v > 99.4) v = 100;
      setN(Math.floor(v));
      if (v < 100) raf = requestAnimationFrame(tick);
      else setPhase('leaving');
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (phase !== 'leaving') return undefined;
    const timers = [setTimeout(onOpened, 250), setTimeout(() => setPhase('gone'), 1300)];
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (phase === 'gone') return null;
  return (
    <div className={`loader ${phase === 'leaving' ? 'is-leaving' : ''}`} role="status" aria-label="Loading TideGold">
      <div className="loader__tide" style={{ transform: `translateY(${100 - n}%)` }} aria-hidden="true"><Crest /></div>
      <Crest className="crest--under" />
      <p className="loader__brand" aria-hidden="true">TIDEGOLD</p>
      <p className="loader__note" aria-hidden="true">Concept site · proposed business</p>
      <p className="loader__count" aria-hidden="true">{String(n).padStart(3, '0')}</p>
    </div>
  );
}
