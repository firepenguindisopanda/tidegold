import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import StoryStage, { goToChapter } from './sections/StoryStage.jsx';
import Products from './sections/Products.jsx';
import { Market, Risks, Background, Close, Footer } from './sections/Closing.jsx';
import Loader from './components/Loader.jsx';
import Marquee from './components/Marquee.jsx';
import { useReducedMotion } from './hooks/index.js';
import { gsap, ScrollTrigger } from './lib/motion.js';
import { REASON, STATIC, setMotion } from './lib/mode.js';

function Nav() {
  const [solid, setSolid] = useState(false);
  const [current, setCurrent] = useState('');
  const bar = useRef(null);
  useEffect(() => {
    const onScroll = () => {
      setSolid(window.scrollY > 40);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);
  // highlight the link of the section that is crossing the middle of the screen
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const staged = () => document.documentElement.classList.contains('tg-stage-on');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        // on the pinned stage every chapter sits on screen at once, so the stage reports its own (below)
        if (e.isIntersecting && !(staged() && e.target.closest('.stage'))) setCurrent(e.target.id);
      });
    }, { rootMargin: '-50% 0px -50% 0px' });
    document.querySelectorAll('main > section[id], main .chapter[id]').forEach((el) => io.observe(el));
    const onChapter = (e) => setCurrent(e.detail);
    window.addEventListener('tg:chapter', onChapter);
    return () => { io.disconnect(); window.removeEventListener('tg:chapter', onChapter); };
  }, []);
  const link = (id, label) => <a href={`#${id}`} onClick={(e) => goToChapter(e, id)} aria-current={current === id ? 'true' : undefined}>{label}</a>;
  return (
    <header className={`nav ${solid ? 'is-solid' : ''}`}>
      <a className="nav__brand" href="#top" aria-label="TideGold Bioproducts, back to top">
        <svg className="nav__mark" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#034c48" />
          <path d="M4 19c4-4 8-4 12 0s8 4 12 0" fill="none" stroke="#fcd678" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M6 23.5c3.5-2.6 7-2.6 10 0s6.5 2.6 10 0" fill="none" stroke="#dba46f" strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
        </svg>
        <span>TIDEGOLD</span>
      </a>
      <nav className="nav__links" aria-label="Sections">
        {link('problem', 'Problem')}
        {link('model', 'Paid twice')}
        {link('process', 'How it works')}
        {link('products', 'Products')}
        {link('customers', 'Numbers')}
        {link('risks', 'Risks')}
      </nav>
      <span className="nav__tag">Proposed business</span>
      <button type="button" className="nav__motion" aria-pressed={!STATIC} onClick={() => setMotion(STATIC)} title={STATIC ? 'Switch on the 3D and scroll animation' : 'Switch to the static version of this page'}>
        <i aria-hidden="true" />Motion<span className="sr-only">: {STATIC ? 'off' : 'on'}</span>
      </button>
      <span className="nav__progress" ref={bar} aria-hidden="true" />
    </header>
  );
}

// Pointer polish on devices with a mouse: buttons lean toward the pointer, and cards marked
// data-glow get a soft light that follows it.
function usePointerPolish(reduced) {
  useEffect(() => {
    if (reduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    const onMove = (e) => {
      const el = e.target.closest?.('[data-glow]');
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    const undo = [...document.querySelectorAll('.btn')].map((btn) => {
      const xTo = gsap.quickTo(btn, 'x', { duration: 0.45, ease: 'power3' });
      const yTo = gsap.quickTo(btn, 'y', { duration: 0.45, ease: 'power3' });
      const move = (e) => {
        const r = btn.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * 0.28);
        yTo((e.clientY - r.top - r.height / 2) * 0.4);
      };
      const leave = () => { xTo(0); yTo(0); };
      btn.addEventListener('pointermove', move);
      btn.addEventListener('pointerleave', leave);
      return () => {
        btn.removeEventListener('pointermove', move);
        btn.removeEventListener('pointerleave', leave);
        gsap.set(btn, { clearProps: 'transform' });
      };
    });
    return () => { window.removeEventListener('pointermove', onMove); undo.forEach((f) => f()); };
  }, [reduced]);
}

// Shown when the page chose the static version by itself, so the visitor knows there is more and can ask for it
function StaticNotice() {
  const [shown, setShown] = useState(true);
  if (!shown) return null;
  return (
    <div className="notice" role="status">
      <p>{REASON === 'slow' ? 'The animated version was running slowly here, so this is the static version.' : 'This device may struggle with the animated version, so this is the static version.'}</p>
      <button type="button" className="notice__go" onClick={() => setMotion(true)}>Turn motion on</button>
      <button type="button" className="notice__x" onClick={() => setShown(false)} aria-label="Dismiss">×</button>
    </div>
  );
}

export default function App() {
  const reduced = useReducedMotion();
  const [heroReady, setHeroReady] = useState(false);
  // the page "opens" when the loading curtain lifts; with reduced motion there is no curtain
  const [opened, setOpened] = useState(reduced);
  usePointerPolish(reduced);

  useEffect(() => { document.documentElement.classList.toggle('is-loading', !opened); }, [opened]);

  // Smooth, eased scrolling (skipped when the visitor prefers reduced motion), in step with the scroll animations
  useEffect(() => {
    if (reduced || !opened) return undefined;
    const lenis = new Lenis({ anchors: true, lerp: 0.1 });
    window.__lenis = lenis; // the header links use it to glide to a chapter
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis.destroy(); delete window.__lenis; };
  }, [reduced, opened]);

  // Scroll animations measure the page; measure again whenever its height changes (images, fonts, 3D loading)
  useEffect(() => {
    if (!('ResizeObserver' in window)) return undefined;
    let t;
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 200); });
    ro.observe(document.body);
    return () => { clearTimeout(t); ro.disconnect(); };
  }, []);

  return (
    <>
      {!reduced && <Loader done={heroReady} onOpened={() => setOpened(true)} />}
      <a className="skip" href="#problem">Skip to content</a>
      <Nav />
      <main>
        <StoryStage opened={opened} onSettled={() => setHeroReady(true)} />
        <Marquee items={['Paid to clear', 'Paid to sell']} />
        <Products />
        <Marquee wave items={['Every batch tested', 'Every bottle traceable']} />
        <Market />
        <Risks />
        <Background />
        <Close />
      </main>
      <Footer />
      {STATIC && (REASON === 'slow' || REASON === 'device') && <StaticNotice />}
    </>
  );
}
