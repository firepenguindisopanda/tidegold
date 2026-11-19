import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import Hero from './sections/Hero.jsx';
import { Problem, Model, Process } from './sections/Story.jsx';
import Products from './sections/Products.jsx';
import { Customers, Numbers, Risks, Close, Footer } from './sections/Closing.jsx';
import { useReducedMotion } from './hooks/index.js';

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
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setCurrent(e.target.id); });
    }, { rootMargin: '-50% 0px -50% 0px' });
    document.querySelectorAll('main > section[id]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  const link = (id, label) => <a href={`#${id}`} aria-current={current === id ? 'true' : undefined}>{label}</a>;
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
        {link('risks', 'Risks')}
      </nav>
      <span className="nav__tag">Proposed business</span>
      <span className="nav__progress" ref={bar} aria-hidden="true" />
    </header>
  );
}

export default function App() {
  const reduced = useReducedMotion();

  // Smooth, eased scrolling (skipped when the visitor prefers reduced motion)
  useEffect(() => {
    if (reduced) return undefined;
    const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.1 });
    if (import.meta.env.DEV) window.__lenis = lenis; // handy when testing scroll positions
    return () => lenis.destroy();
  }, [reduced]);

  return (
    <>
      <a className="skip" href="#problem">Skip to content</a>
      <Nav />
      <main>
        <Hero />
        <Problem />
        <Model />
        <Process />
        <Products />
        <Customers />
        <Numbers />
        <Risks />
        <Close />
      </main>
      <Footer />
    </>
  );
}
