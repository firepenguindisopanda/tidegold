import { useEffect, useRef } from 'react';
import Reveal from '../components/Reveal.jsx';
import Icon from '../components/Icon.jsx';
import { TideBand, WaveEdge } from '../components/Waves.jsx';

const Draft = () => <span className="draft">Draft</span>;

export function Problem() {
  return (
    <section className="section section--deep section--tide" id="problem">
      <TideBand seaweed />
      <div className="wrap">
        <Reveal className="clock">
          <span className="clock__time">6:00</span>
          <div>
            <p className="eyebrow">01 · The problem</p>
            <h2 className="h2">It’s 6 a.m. Guests arrive at noon.</h2>
            <p className="muted">
              Overnight, the tide brought something in: brown seaweed piled along the shore, and the smell of rotten eggs.{' '}
              <em className="note">Dramatised scenario for illustration.</em>
            </p>
          </div>
        </Reveal>

        <Reveal className="timeline-fact">
          <span className="big-num">2011</span>
          <p>Since 2011, large sargassum blooms have drifted across the Atlantic onto Caribbean shores. In Trinidad it lands mostly on the east coast; in Tobago the whole island is exposed. Even Store Bay, rarely affected before, has been inundated in the last two years.</p>
        </Reveal>

        <div className="cards cards--3">
          <Reveal as="article" className="card card--icon">
            <Icon name="fumes" />
            <h3 className="card__k">Health</h3>
            <p>Rotting sargassum smells of rotten eggs, irritates the skin and can trigger breathing problems.</p>
          </Reveal>
          <Reveal as="article" className="card card--icon" delay={80}>
            <Icon name="fish" />
            <h3 className="card__k">Nature + livelihoods</h3>
            <p>It damages seagrass, coral reefs and fisheries, and the fisherfolk who depend on them.</p>
          </Reveal>
          <Reveal as="article" className="card card--icon" delay={160}>
            <Icon name="umbrella" />
            <h3 className="card__k">Tourism</h3>
            <p>It makes beaches unusable and drives visitors away. Tobago, which depends heavily on tourism, is especially exposed.</p>
          </Reveal>
        </div>

        <Reveal className="callout">
          <p className="callout__lead">Clean-up today is ad hoc.</p>
          <p>A national task force found no budget set aside for it. In Tobago, the THA clears beaches with its own staff and URP workers, while hotels pay for their own: the president of the Tobago Hotel and Tourism Association reported spending over a quarter of a million dollars clearing Blue Waters Inn. The collected seaweed is usually dumped.</p>
        </Reveal>
        <p className="source">Sources: Gittens (2026), UWI Today; Trinidad Guardian (2025a, 2025b, 2026a).</p>
      </div>
    </section>
  );
}

export function Model() {
  return (
    <section className="section" id="model">
      <WaveEdge />
      <div className="wrap">
        <Reveal as="p" className="eyebrow">02 · The idea</Reveal>
        <Reveal as="h2" className="h2">What if the seaweed was the raw material?</Reveal>
        <div className="twice">
          <Reveal as="article" className="twice__card">
            <span className="twice__n">1</span>
            <img className="twice__art twice__art--sprig" src="./assets/sprig-cutout.webp" alt="" loading="lazy" />
            <h3>Paid to clear</h3>
            <p>Hotels and beach operators pay for planned, contracted clearing of their beaches, with a monthly report of tonnes removed and beach-clear days.</p>
            <p className="price">From <strong>TT$12,000</strong> per client per month <Draft /></p>
          </Reveal>
          <div className="twice__plus" aria-hidden="true">+</div>
          <Reveal as="article" className="twice__card" delay={120}>
            <span className="twice__n">2</span>
            <img className="twice__art" src="./assets/products-cutout.webp" alt="" loading="lazy" />
            <h3>Paid to sell</h3>
            <p>The same seaweed becomes TideGold Liquid and TideGold Soil, sold to farmers, home gardeners, landscapers and agro-shops.</p>
            <p className="price"><strong>TT$60</strong> Liquid · <strong>TT$70</strong> Soil, wholesale <Draft /></p>
          </Reveal>
        </div>
        <Reveal className="partners">
          <p><strong>Not the first, and not alone.</strong> Caribbean Chemicals has piloted a sargassum liquid biostimulant, Spargassum makes sargassum skincare in Tobago, and UWI is building a free early-warning app. We see them as possible partners. Our difference is the connected model: acting on early warnings, paid clearing contracts, tested products and QR traceability.</p>
        </Reveal>
      </div>
    </section>
  );
}

const STEPS = [
  { name: 'Warn', text: 'Weekly satellite alerts, including UWI’s early-warning app, show when mats are approaching.', icon: <><circle cx="24" cy="24" r="6" /><path d="M14 14l-6-6M34 34l6 6M10 22l12-12 4 4-12 12zM26 34l12-12 4 4-12 12z" /></> },
  { name: 'Check', text: 'Satellites can’t say exactly where it will land, so our drone flights and beach patrols check.', icon: <><rect x="18" y="20" width="12" height="8" rx="2" /><path d="M18 22H8M30 22h10M8 18v8M40 18v8M24 28v6M20 38h8" /></> },
  { name: 'Dispatch', text: 'A simple dashboard plans crew schedules and truck routes.', icon: <><circle cx="12" cy="36" r="4" /><circle cx="36" cy="12" r="4" /><path d="M16 36h10a6 6 0 000-12h-4a6 6 0 010-12h10" /></> },
  { name: 'Harvest', text: 'Local fisherfolk crews collect it fresh, before it rots on the beach.', icon: <><path d="M6 32c4-3 8-3 12 0s8 3 12 0 8-3 12 0M14 30V12M10 12h8M24 26c0-6 4-10 10-10" /><circle cx="35" cy="15" r="2" /></> },
  { name: 'Process', text: 'Washed, dried, shredded and composted, or made into the liquid tonic.', icon: <path d="M6 22L24 8l18 14M10 20v20h28V20M16 28h16M16 34h16" /> },
  { name: 'Test', text: 'Every batch is checked for arsenic and heavy metals before anything is sold.', icon: <path d="M19 6h10M21 6v12L10 38a3 3 0 003 4h22a3 3 0 003-4L27 18V6M15 30h18" /> },
];

export function Process() {
  const list = useRef(null);

  // The connecting line fills, and steps light up, as the list scrolls through the screen
  useEffect(() => {
    const el = list.current;
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const fill = Math.min(1, Math.max(0, (vh * 0.82 - r.top) / (r.height * 0.4 + vh * 0.35)));
      el.style.setProperty('--fill', fill.toFixed(3));
      [...el.children].forEach((li, i) => li.classList.toggle('is-lit', fill * 6 >= i + 0.35 || fill >= 0.999));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <section className="section section--deep" id="process">
      <WaveEdge deep />
      <div className="wrap">
        <Reveal as="p" className="eyebrow">03 · How it works</Reveal>
        <Reveal as="h2" className="h2">Beach to bottle in six steps</Reveal>
        <ol className="steps" ref={list}>
          {STEPS.map((s, i) => (
            <li className="step" key={s.name}>
              <svg viewBox="0 0 48 48" aria-hidden="true">{s.icon}</svg>
              <span className="step__n">{String(i + 1).padStart(2, '0')}</span>
              <h3>{s.name}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
        <Reveal className="tools">
          <h3>Tools, not hype</h3>
          <p>The technology is deliberately simple: satellite alerts and drone checks tell us where to send people, a dashboard plans crews, low-cost sensors watch temperature and moisture in the dryer and compost, and QR codes link each batch to its lab results. We don’t claim to predict exact landing spots. Technology supports the people doing the work.</p>
        </Reveal>
      </div>
    </section>
  );
}
