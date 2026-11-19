import { lazy, Suspense, useEffect, useState } from 'react';
import SceneBoundary from '../components/SceneBoundary.jsx';
import { heroScroll } from '../lib/heroScroll.js';
import { hasWebGL, useFontsReady, useInView, useReducedMotion } from '../hooks/index.js';

// start fetching the 3D code straight away, in parallel with the fonts
const sceneCode = import('../three/HeroScene.jsx');
const HeroScene = lazy(() => sceneCode);

const BEATS = [
  {
    eyebrow: 'A proposed Trinidad & Tobago business',
    title: ['Turning the tide', <span className="gold">into gold.</span>],
    lede: 'TideGold Bioproducts would clear sargassum from beaches before it rots, then turn it into a plant tonic and a soil conditioner for local growers.',
  },
  {
    eyebrow: 'One coastal problem',
    title: ['Paid to clear.', <span className="gold">Paid to sell.</span>],
    lede: 'Hotels and beach operators pay for planned clearing. The seaweed we collect becomes TideGold Liquid and TideGold Soil.',
  },
  {
    eyebrow: 'Tested and traceable',
    title: ['Every batch tested.', <span className="gold">Every bottle traceable.</span>],
    lede: 'Each batch would be lab-tested for arsenic and heavy metals. A QR code shows the beach, the harvest date and the lab result.',
  },
];

export default function Hero({ opened = true, onSettled }) {
  const reduced = useReducedMotion();
  const fontsReady = useFontsReady();
  const [stageRef, inView] = useInView();
  const [beat, setBeat] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(() => !hasWebGL());

  // Scroll through the tall stage drives the scene: 0..1 across three beats
  useEffect(() => {
    const el = stageRef.current;
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      const p = Math.min(1, Math.max(0, -r.top / span));
      heroScroll.progress = p;
      const b = p < 0.25 ? 0 : p < 0.75 ? 1 : 2;
      if (b !== heroScroll.beat) { heroScroll.beat = b; setBeat(b); }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [stageRef]);

  // tell the page the hero has either drawn or given up, so the loading curtain can lift
  useEffect(() => { if (ready || failed) onSettled?.(); }, [ready, failed]); // eslint-disable-line react-hooks/exhaustive-deps
  // a page reloaded part-way down never draws the hero (it is off screen), so don't hold the curtain for it
  useEffect(() => {
    const t = setTimeout(() => { if (stageRef.current.getBoundingClientRect().bottom < 0) onSettled?.(); }, 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // the camera push-in and the headline start when the curtain lifts
  useEffect(() => { heroScroll.opened = opened; }, [opened]);

  const show3D = !failed && fontsReady;
  useEffect(() => { if (fontsReady) performance.mark('tg:fonts-ready'); }, [fontsReady]);

  // once the hero has settled, let the rest of the page warm up its own 3D (see Products.jsx)
  useEffect(() => {
    if (!ready && !failed) return undefined;
    const t = setTimeout(() => window.dispatchEvent(new Event('tg:hero-settled')), 1500);
    return () => clearTimeout(t);
  }, [ready, failed]);

  return (
    <section
      ref={stageRef}
      className={`stage ${ready ? 'is-ready' : ''} ${failed ? 'is-static' : ''}`}
      id="top"
      aria-label="Introduction"
    >
      <div className="stage__sticky">
        <div className="stage__poster" aria-hidden="true">
          <picture>
            <source srcSet="./assets/tidegold-products.webp" type="image/webp" />
            <img src="./assets/tidegold-products.jpg" alt="" width="1536" height="1024" fetchPriority="high" />
          </picture>
        </div>
        {show3D && (
          <SceneBoundary onError={() => setFailed(true)}>
            <Suspense fallback={null}>
              <HeroScene active={inView} reduced={reduced} onReady={() => { performance.mark('tg:hero-ready'); setReady(true); }} onError={() => { setReady(false); setFailed(true); }} />
            </Suspense>
          </SceneBoundary>
        )}
        <div className="stage__scrim" aria-hidden="true" />

        {BEATS.map((b, i) => {
          const Title = i === 0 ? 'h1' : 'h2';
          return (
            <div key={b.eyebrow} className={`beat ${beat === i && opened ? 'is-active' : ''}`} aria-hidden={beat === i ? undefined : 'true'}>
              <p className="eyebrow">{b.eyebrow}</p>
              <Title className={`display ${i ? 'display--md' : ''}`}>
                {/* each line rises out of its own mask */}
                {b.title.map((line, k) => <span className="line" key={k}><span>{line}</span></span>)}
              </Title>
              <p className="lede">{b.lede}</p>
              {i === 0 && (
                <div className="cta-row">
                  <a className="btn btn--gold" href="#model" tabIndex={beat === 0 ? 0 : -1}>See the model</a>
                  <a className="btn btn--ghost" href="#products" tabIndex={beat === 0 ? 0 : -1}>The products</a>
                </div>
              )}
            </div>
          );
        })}

        <div className="stage__meta" aria-hidden="true">
          <div className="stage__dots">
            {BEATS.map((b, i) => <i key={b.eyebrow} className={beat === i ? 'is-on' : ''} />)}
          </div>
          <span className="stage__hint">Scroll<span className="stage__hint-line" /></span>
          <span className="stage__drag">Drag to turn</span>
        </div>
        <p className="stage__label">{failed ? 'Concept mockup. Not a real product photo.' : '3D concept render. Not a real product photo.'}</p>
        {!failed && <p className="stage__loading" aria-hidden="true">Loading 3D…</p>}
      </div>
    </section>
  );
}
