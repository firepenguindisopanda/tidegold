import { useEffect, useState } from 'react';
import { useInView, useReducedMotion } from '../hooks/index.js';

const fmt = (n) => n.toLocaleString('en-US');

// Counts up to a figure once it is on screen. Shows the final value straight away with reduced motion.
export default function CountUp({ value, prefix = '', className }) {
  const [ref, inView] = useInView({ once: true, threshold: 0.6 });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (!inView || reduced) { setShown(value); return undefined; }
    let raf;
    const t0 = performance.now(), dur = 1400;
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      setShown(k === 1 ? value : Math.round((value * (1 - (1 - k) ** 3)) / 100) * 100);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced, value]);

  return <span ref={ref} className={className}>{prefix}{fmt(shown)}</span>;
}
