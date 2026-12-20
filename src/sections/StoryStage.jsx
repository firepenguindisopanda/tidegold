import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import SceneBoundary from '../components/SceneBoundary.jsx';
import Icon from '../components/Icon.jsx';
import { TideBand } from '../components/Waves.jsx';
import { dayAt, goldAt, heroScroll } from '../lib/heroScroll.js';
import { STATIC } from '../lib/mode.js';
import { STAGE_MQ } from '../lib/motion.js';
import { clamp, lerp, smoothstep } from '../lib/noise.js';
import { hasWebGL, useFontsReady, useInView, useMediaQuery, useReducedMotion } from '../hooks/index.js';

// start fetching the 3D code straight away, in parallel with the fonts (not needed on the static page)
const sceneCode = STATIC ? null : import('../three/HeroScene.jsx');
const HeroScene = lazy(() => sceneCode);

// The story, one chapter per screen. `span` is how much scrolling a chapter gets (1 = one screen height);
// `nav` is the header link that lights up while it is showing. The 3D scene has one camera pose per chapter
// (POSES in three/HeroScene.jsx), in this order.
export const CHAPTERS = [
  { id: 'top', span: 1 },
  { id: 'problem', span: 1.2, nav: 'problem' },
  { id: 'harms', span: 1, nav: 'problem' },
  { id: 'model', span: 0.9, nav: 'model' },
  { id: 'twice', span: 1.3, nav: 'model' },
  { id: 'sum', span: 0.9, nav: 'model' },
  { id: 'process', span: 1.7, nav: 'process' },
  { id: 'tested', span: 1, nav: 'process' },
];
const TOTAL = CHAPTERS.reduce((sum, c) => sum + c.span, 0);
const STARTS = CHAPTERS.map((_, i) => CHAPTERS.slice(0, i).reduce((sum, c) => sum + c.span, 0) / TOTAL);

// Where to scroll to for a chapter while the stage is pinned (its copy is layered, not laid out down the page)
export function chapterScrollTop(id) {
  const i = CHAPTERS.findIndex((c) => c.id === id);
  const stage = document.getElementById('top');
  if (i < 0 || !stage) return null;
  const span = stage.offsetHeight - window.innerHeight;
  return stage.offsetTop + (STARTS[i] + 0.12 * (CHAPTERS[i].span / TOTAL)) * span;
}

// Click handler for links to a chapter: while the stage is pinned it glides to that chapter's part of the
// scroll, and keeps the click from the smooth scroller, which would aim at the layered copy instead.
export function goToChapter(e, id) {
  if (!document.documentElement.classList.contains('tg-stage-on')) return;
  const y = chapterScrollTop(id);
  if (y == null) return;
  e.preventDefault();
  e.nativeEvent?.stopImmediatePropagation();
  e.stopPropagation();
  if (window.__lenis) window.__lenis.scrollTo(y); else window.scrollTo({ top: y, behavior: 'smooth' });
}

const HARMS = [
  ['fumes', 'Health', 'Rotting sargassum smells of rotten eggs, irritates the skin and can trigger breathing problems.'],
  ['fish', 'Nature + livelihoods', 'It damages seagrass, coral reefs and fisheries, and the fisherfolk who depend on them.'],
  ['umbrella', 'Tourism', 'It makes beaches unusable and drives visitors away. Tobago, which depends heavily on tourism, is especially exposed.'],
];

const STEPS = [
  { name: 'Warn', text: 'Weekly satellite alerts, and UWI’s early-warning app once it launches, show when mats are approaching.', icon: <><circle cx="24" cy="24" r="6" /><path d="M14 14l-6-6M34 34l6 6M10 22l12-12 4 4-12 12zM26 34l12-12 4 4-12 12z" /></> },
  { name: 'Check', text: 'Satellites can’t say exactly where it will land, so our drone flights and beach patrols check.', icon: <><rect x="18" y="20" width="12" height="8" rx="2" /><path d="M18 22H8M30 22h10M8 18v8M40 18v8M24 28v6M20 38h8" /></> },
  { name: 'Dispatch', text: 'A simple dashboard plans crew schedules and truck routes.', icon: <><circle cx="12" cy="36" r="4" /><circle cx="36" cy="12" r="4" /><path d="M16 36h10a6 6 0 000-12h-4a6 6 0 010-12h10" /></> },
  { name: 'Harvest', text: 'Local fisherfolk crews collect it fresh, before it rots on the beach.', icon: <><path d="M6 32c4-3 8-3 12 0s8 3 12 0 8-3 12 0M14 30V12M10 12h8M24 26c0-6 4-10 10-10" /><circle cx="35" cy="15" r="2" /></> },
  { name: 'Process', text: 'Washed, dried, shredded and composted, or made into the liquid tonic.', icon: <path d="M6 22L24 8l18 14M10 20v20h28V20M16 28h16M16 34h16" /> },
  { name: 'Test', text: 'Every batch is checked for arsenic and heavy metals before anything is sold.', icon: <path d="M19 6h10M21 6v12L10 38a3 3 0 003 4h22a3 3 0 003-4L27 18V6M15 30h18" /> },
];

const Draft = () => <span className="draft">Draft</span>;
const clockText = (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

// One screen of the story. On the pinned stage only the current chapter shows; laid out down the page they all do.
function Chapter({ id, on, children }) {
  return <div className={`chapter chapter--${id} ${on ? 'is-active' : ''}`} id={id === 'top' ? undefined : id}>{children}</div>;
}

export default function StoryStage({ opened = true, onSettled }) {
  const reduced = useReducedMotion();
  const fontsReady = useFontsReady();
  const [stageRef, inView] = useInView();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(() => STATIC || !hasWebGL());
  // "staged": the story plays on one pinned screen. Otherwise the chapters are ordinary blocks down the page.
  const staged = useMediaQuery(STAGE_MQ) && !failed;
  const [beat, setBeat] = useState(0);
  const [lit, setLit] = useState(-1);   // last of the six steps to light up
  const [both, setBoth] = useState(false); // second "paid" card showing
  const view = useRef(null);
  const time = useRef(null);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('tg-stage-on', staged);
    return () => document.documentElement.classList.remove('tg-stage-on');
  }, [staged]);

  // Scrolling through the tall stage picks the chapter and drives the 3D scene, the clock and the sun
  useEffect(() => {
    const el = stageRef.current;
    if (!staged) {
      Object.assign(heroScroll, { progress: 0, beat: 0, local: 0, s: 0 });
      setBeat(0);
      if (time.current) time.current.textContent = '6:00';
      return undefined;
    }
    let lastNav;
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 1);
      let i = CHAPTERS.length - 1;
      while (i > 0 && p < STARTS[i]) i--;
      const local = clamp((p - STARTS[i]) / (CHAPTERS[i].span / TOTAL), 0, 1);
      // the camera holds its pose for most of a chapter, then glides to the next one
      const s = i + (i < CHAPTERS.length - 1 ? smoothstep(0.62, 1, local) : 0);
      Object.assign(heroScroll, { progress: p, beat: i, local, s });
      setBeat(i);
      setLit(i < 6 ? -1 : i > 6 ? 5 : Math.min(5, Math.floor(local * 6.6)));
      setBoth(i > 4 || (i === 4 && local > 0.36));

      // the clock runs from 6:00 to noon across its chapter
      const minutes = i < 1 ? 360 : i > 1 ? 720 : 360 + Math.round((clamp(local / 0.85, 0, 1) * 360) / 5) * 5;
      const text = clockText(minutes);
      if (time.current && time.current.textContent !== text) time.current.textContent = text;

      // the sun climbs from the horizon to high noon, fades for the idea, and flares again for "paid twice"
      const day = dayAt(s), gold = goldAt(s);
      const morning = smoothstep(0.6, 1.1, s) * (1 - smoothstep(2.6, 3.2, s));
      const flare = s > 4 ? gold : 0;
      view.current.style.setProperty('--sun-x', `${lerp(lerp(56, 90, day), 70, flare) }%`);
      view.current.style.setProperty('--sun-y', `${lerp(lerp(64, 10, day), 40, flare)}%`);
      view.current.style.setProperty('--sun', Math.max(morning * lerp(0.55, 1, day), flare * 0.9).toFixed(3));

      const nav = CHAPTERS[i].nav || '';
      if (nav !== lastNav) { lastNav = nav; window.dispatchEvent(new CustomEvent('tg:chapter', { detail: nav })); }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [stageRef, staged]);

  const show3D = !failed && fontsReady;
  useEffect(() => { if (fontsReady) performance.mark('tg:fonts-ready'); }, [fontsReady]);
  // tell the page the hero has either drawn or given up, so the loading curtain can lift
  useEffect(() => { if (ready || failed) onSettled?.(); }, [ready, failed]); // eslint-disable-line react-hooks/exhaustive-deps
  // a page reloaded part-way down never draws the hero (it is off screen), so don't hold the curtain for it
  useEffect(() => {
    const t = setTimeout(() => { if (view.current.getBoundingClientRect().bottom < 0) onSettled?.(); }, 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the camera push-in and the headline start when the curtain lifts
  useEffect(() => { heroScroll.opened = opened; }, [opened]);

  // once the hero has settled, let the rest of the page warm up its own 3D (see Products.jsx)
  useEffect(() => {
    if (!ready && !failed) return undefined;
    const t = setTimeout(() => window.dispatchEvent(new Event('tg:hero-settled')), 1500);
    return () => clearTimeout(t);
  }, [ready, failed]);

  const on = (i) => !staged || beat === i;
  const lines = (...parts) => parts.map((line, k) => <span className="line" key={k}><span>{line}</span></span>);

  return (
    <section
      ref={stageRef}
      className={`stage ${ready ? 'is-ready' : ''} ${failed ? 'is-static' : ''}`}
      id="top"
      data-beat={beat}
      aria-label="The TideGold story"
    >
      <div className="stage__view" ref={view}>
        <div className="stage__poster" aria-hidden="true">
          {/* path-traced render of the same models (scripts/blender/render-hero.py); fades into the live scene */}
          <picture>
            <source srcSet="./assets/hero-render-sm.webp 768w, ./assets/hero-render.webp 2304w" sizes="(max-aspect-ratio: 1/1) 125vw, min(61vw, 132vh)" type="image/webp" />
            <img src="./assets/hero-render.jpg" alt="" width="1536" height="1024" fetchPriority="high" />
          </picture>
        </div>
        {show3D && (
          <SceneBoundary onError={() => setFailed(true)}>
            <Suspense fallback={null}>
              <HeroScene active={inView} reduced={reduced} onReady={() => { performance.mark('tg:hero-ready'); setReady(true); }} onError={() => { setReady(false); setFailed(true); }} />
            </Suspense>
          </SceneBoundary>
        )}
        <div className="stage__sun" aria-hidden="true" />
        <div className="stage__scrim" aria-hidden="true" />

        <div className={`beat ${beat === 0 && opened ? 'is-active' : ''}`}>
          <p className="eyebrow">A proposed Trinidad &amp; Tobago business</p>
          <h1 className="display">{lines('Turning the tide', <span className="gold">into gold.</span>)}</h1>
          <p className="lede">TideGold Bioproducts would clear sargassum from beaches before it rots, then turn it into a plant tonic and a soil conditioner for local growers.</p>
          <div className="cta-row">
            <a className="btn btn--gold" href="#model" onClick={(e) => goToChapter(e, 'model')} tabIndex={beat === 0 ? 0 : -1}>See the model</a>
            <a className="btn btn--ghost" href="#products" tabIndex={beat === 0 ? 0 : -1}>The products</a>
          </div>
        </div>

        <div className="stage__meta" aria-hidden="true">
          <div className="stage__dots">
            {CHAPTERS.map((c, i) => <i key={c.id} className={beat === i ? 'is-on' : ''} />)}
          </div>
          <span className="stage__hint">Scroll<span className="stage__hint-line" /></span>
          <span className="stage__drag">Drag to turn</span>
        </div>
        <p className="stage__label">{failed ? 'Concept mockup. Not a real product photo.' : '3D concept render. Not a real product photo.'}</p>
        {!failed && <p className="stage__loading" aria-hidden="true">Loading 3D…</p>}
      </div>

      <div className="chapters">
        <TideBand seaweed />

        <Chapter id="problem" on={on(1)}>
          <span className="clock__time" ref={time}>6:00</span>
          <p className="eyebrow">01 · The problem</p>
          <h2 className="h2">It’s 6 a.m. Guests arrive at noon.</h2>
          <p className="muted">
            Overnight, the tide brought something in: brown seaweed piled along the shore, and the smell of rotten eggs.{' '}
            <em className="note">Dramatised scenario for illustration.</em>
          </p>
        </Chapter>

        <Chapter id="harms" on={on(2)}>
          <ul className="harms">
            {HARMS.map(([icon, k, text]) => (
              <li className="harm" key={k}>
                <Icon name={icon} />
                <div>
                  <h3 className="card__k">{k}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Chapter>

        <Chapter id="model" on={on(3)}>
          <p className="eyebrow">02 · The idea</p>
          <h2 className="display display--md">{lines('What if the seaweed', 'was the', <span className="gold">raw material?</span>)}</h2>
        </Chapter>

        <Chapter id="twice" on={on(4)}>
          <div className={`twice ${!staged || both ? 'is-both' : ''}`}>
            <article className="twice__card">
              <span className="twice__n">1</span>
              <img className="twice__art twice__art--sprig" src="./assets/sprig-cutout.webp" alt="" loading="lazy" />
              <h3>Paid to clear</h3>
              <p>Hotels and beach operators pay for planned, contracted clearing of their beaches, with a monthly report of tonnes removed and beach-clear days.</p>
              <p className="price">From <strong>TT$12,000</strong> per client per month <Draft /></p>
            </article>
            <div className="twice__plus" aria-hidden="true">+</div>
            <article className="twice__card">
              <span className="twice__n">2</span>
              <img className="twice__art" src="./assets/products-cutout.webp" alt="" loading="lazy" />
              <h3>Paid to sell</h3>
              <p>The same seaweed becomes TideGold Liquid and TideGold Soil, sold to farmers, home gardeners, landscapers and agro-shops.</p>
              <p className="price"><strong>TT$60</strong> Liquid · <strong>TT$70</strong> Soil, wholesale <Draft /></p>
            </article>
          </div>
        </Chapter>

        <Chapter id="sum" on={on(5)}>
          <p className="display sum">{lines('One resource.', <span className="gold">Paid twice.</span>)}</p>
          <p className="lede">Hotels and beach operators pay for planned clearing. The seaweed we collect becomes TideGold Liquid and TideGold Soil.</p>
        </Chapter>

        <Chapter id="process" on={on(6)}>
          <p className="eyebrow">03 · How it works</p>
          <h2 className="h2">Beach to bottle in six steps</h2>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li className={`step ${!staged || i <= lit ? 'is-lit' : ''} ${staged && i === lit ? 'is-now' : ''}`} key={s.name}>
                <svg viewBox="0 0 48 48" aria-hidden="true">{s.icon}</svg>
                <span className="step__n">{String(i + 1).padStart(2, '0')}</span>
                <h3>{s.name}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </Chapter>

        <Chapter id="tested" on={on(7)}>
          <p className="eyebrow">Tested and traceable</p>
          <h2 className="display display--md">{lines('Every batch tested.', <span className="gold">Every bottle traceable.</span>)}</h2>
          <p className="lede">Each batch would be lab-tested for arsenic and heavy metals. A QR code shows the beach, the harvest date and the lab result.</p>
        </Chapter>
      </div>
    </section>
  );
}
