import { useLayoutEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { STATIC } from './mode.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
export { gsap, ScrollTrigger, SplitText };

// The story stage (one pinned screen that plays the story as you scroll) needs a screen wide and tall
// enough to hold it. It never runs with reduced motion or on the static version of the page.
export const STAGE_MQ = STATIC ? 'not all' : '(min-width: 961px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)';
export const MOTION_MQ = STATIC ? 'not all' : '(prefers-reduced-motion: no-preference)';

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
