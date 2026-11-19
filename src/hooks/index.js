import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { onReducedChange, prefersReduced } from '../lib/mode.js';

// True with the operating system's reduce-motion setting, and always on the static version of the page
export function useReducedMotion() {
  return useSyncExternalStore(onReducedChange, prefersReduced, () => false);
}

export function useMediaQuery(query) {
  return useSyncExternalStore(
    (cb) => { const mq = window.matchMedia(query); mq.addEventListener('change', cb); return () => mq.removeEventListener('change', cb); },
    () => window.matchMedia(query).matches,
    () => false
  );
}

// True while the element is on screen (or once it has been, with { once: true })
export function useInView({ once = false, threshold = 0, rootMargin = '0px' } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (!('IntersectionObserver' in window)) { setInView(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
      if (entry.isIntersecting && once) io.disconnect();
    }, { threshold, rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [once, threshold, rootMargin]);
  return [ref, inView];
}

// Wait for the label fonts so canvas-drawn packaging uses them (gives up after a short timeout)
export function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => alive && setReady(true);
    const fonts = document.fonts
      ? Promise.all(['800 100px Montserrat', '700 100px Montserrat', '600 100px Montserrat', '500 100px Montserrat'].map((f) => document.fonts.load(f)))
      : Promise.resolve();
    Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(done, done);
    return () => { alive = false; };
  }, []);
  return ready;
}

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
