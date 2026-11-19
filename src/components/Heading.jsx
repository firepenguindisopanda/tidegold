import { useLayoutEffect, useRef } from 'react';
import { gsap, SplitText, MOTION_MQ } from '../lib/motion.js';

// A heading whose lines rise out of a mask the first time it scrolls into view
export default function Heading({ as: Tag = 'h2', className = 'h2', children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(MOTION_MQ, () => {
      let split, alive = true;
      // lines are only known once the display font has loaded
      (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
        if (!alive) return;
        split = SplitText.create(ref.current, {
          type: 'lines', mask: 'lines', linesClass: 'h-line', autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, {
            yPercent: 115, duration: 1, ease: 'power4.out', stagger: 0.09,
            scrollTrigger: { trigger: ref.current, start: 'top 88%', once: true },
          }),
        });
      });
      return () => { alive = false; split?.revert(); };
    });
    return () => mm.revert();
  }, []);
  return <Tag ref={ref} className={className}>{children}</Tag>;
}
