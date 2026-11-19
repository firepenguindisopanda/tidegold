// Decides, once per page load, whether to show the full animated page or the static one.
// Static means: no 3D, no opening curtain, no scroll sequences. The content is the same.
const KEY = 'tg-motion';       // the visitor's own choice, remembered between visits
const AUTO = 'tg-auto-static'; // set for this tab when the 3D turned out too slow

const store = (kind) => { try { return window[kind]; } catch { return null; } };

// True when there is no usable graphics card: no WebGL at all, or WebGL drawn by the processor
function softwareGraphics() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(renderer);
  } catch {
    return true;
  }
}

function decide() {
  if (typeof window === 'undefined') return ['full', 'auto'];
  const asked = new URLSearchParams(window.location.search).get('static');
  if (asked === '1') return ['static', 'link'];
  if (asked === '0') return ['full', 'link'];
  const saved = store('localStorage')?.getItem(KEY);
  if (saved === 'static' || saved === 'full') return [saved, 'choice'];
  if (store('sessionStorage')?.getItem(AUTO)) return ['static', 'slow'];
  if (softwareGraphics()) return ['static', 'device'];
  if (navigator.connection?.saveData) return ['static', 'data'];
  return ['full', 'auto'];
}

// REASON says why: 'link' (?static=1 or 0), 'choice' (the toggle), 'slow', 'device', 'data' or 'auto'
export const [MODE, REASON] = decide();
export const STATIC = MODE === 'static';

const reduceMQ = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
export const prefersReduced = () => STATIC || !!reduceMQ?.matches;
export const onReducedChange = (cb) => { reduceMQ?.addEventListener('change', cb); return () => reduceMQ?.removeEventListener('change', cb); };

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  root.classList.toggle('tg-static', STATIC);
  const sync = () => root.classList.toggle('tg-reduced', prefersReduced());
  sync();
  onReducedChange(sync);
}

// The toggle in the page header. The page reloads so 3D and scroll effects start (or stop) cleanly.
export function setMotion(on) {
  store('localStorage')?.setItem(KEY, on ? 'full' : 'static');
  store('sessionStorage')?.removeItem(AUTO);
  const url = new URL(window.location.href);
  url.searchParams.delete('static');
  window.location.replace(url);
}

// Called when the 3D cannot hold a usable frame rate even at its lowest quality
export function fallBackToStatic() {
  store('sessionStorage')?.setItem(AUTO, '1');
  window.location.reload();
}
