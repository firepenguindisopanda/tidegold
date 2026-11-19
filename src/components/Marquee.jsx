import { useRef } from 'react';
import { WaveEdge } from './Waves.jsx';
import { gsap, MOTION_MQ, useScrollScene } from '../lib/motion.js';

// A band of large drifting words between sections. Decorative: the same phrases appear in the page copy.
// `wave` draws the wave edge on top, for when the section above is the lighter teal.
export default function Marquee({ items, wave = false }) {
  const ref = useRef(null);
  useScrollScene(ref, MOTION_MQ, (el) => {
    gsap.to('.marquee__shift', { xPercent: -10, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
  });
  const row = [...items, ...items, ...items];
  return (
    <div ref={ref} className="marquee" aria-hidden="true">
      {wave && <WaveEdge deep />}
      <div className="marquee__clip"><div className="marquee__shift">
        <div className="marquee__track">
          {[0, 1].map((k) => (
            <span className="marquee__group" key={k}>
              {row.map((t, i) => <span key={i} className={i % 2 ? 'is-outline' : ''}>{t}<i /></span>)}
            </span>
          ))}
        </div>
      </div></div>
    </div>
  );
}
