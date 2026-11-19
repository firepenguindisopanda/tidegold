import { useLayoutEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);
export { gsap, ScrollTrigger, SplitText };

// Pinned scroll sequences only run on screens wide and tall enough to hold them, and never with reduced motion.
// The same query is repeated in styles.css (search for "Pinned sequences"); keep the two in step.
export const PIN_MQ = '(min-width: 961px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)';
export const MOTION_MQ = '(prefers-reduced-motion: no-preference)';

// Runs `build(element, conditions)` while `query` matches and undoes everything it animated when it stops matching.
// Selectors used inside `build` only match inside the element.
export function useScrollScene(ref, query, build) {
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(ref);
    mm.add(query, (ctx) => build(ref.current, ctx.conditions));
    return () => mm.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
