import { useRef } from 'react';
import Reveal from '../components/Reveal.jsx';
import Heading from '../components/Heading.jsx';
import Icon from '../components/Icon.jsx';
import { TideBand, WaveEdge } from '../components/Waves.jsx';
import { gsap, PIN_MQ, useScrollScene } from '../lib/motion.js';

const Draft = () => <span className="draft">Draft</span>;

// Each story section holds a `.pin` block. On large screens it is a tall block with a screen-high sticky
// panel inside, and scrolling through it plays a sequence. On phones, short windows and with reduced motion
// the same markup is an ordinary block (see "Pinned sequences" in styles.css).
const scrub = (el) => ({ trigger: el.querySelector('.pin'), start: 'top top', end: 'bottom bottom', scrub: 0.5 });

const HARMS = [
  ['fumes', 'Health', 'Rotting sargassum smells of rotten eggs, irritates the skin and can trigger breathing problems.'],
  ['fish', 'Nature + livelihoods', 'It damages seagrass, coral reefs and fisheries, and the fisherfolk who depend on them.'],
  ['umbrella', 'Tourism', 'It makes beaches unusable and drives visitors away. Tobago, which depends heavily on tourism, is especially exposed.'],
];

export function Problem() {
  const ref = useRef(null);
  const time = useRef(null);

  // The clock runs from 6:00 to noon while the seaweed tide rises, then the three harms land one by one
  useScrollScene(ref, PIN_MQ, (el) => {
    const clock = { minutes: 360 };
    const show = () => {
      const m = Math.round(clock.minutes / 5) * 5;
      time.current.textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
    };
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: scrub(el) })
      .to(clock, { minutes: 720, duration: 5, onUpdate: show }, 0)
      .fromTo('.rise', { y: () => window.innerHeight * 0.36 + 160 }, { y: 0, duration: 5 }, 0)
      .fromTo('.pin__glow', { opacity: 0 }, { opacity: 1, duration: 5 }, 0)
      .from('.pin .card', { y: 140, opacity: 0, rotate: (i) => [-4, 3, -2][i], duration: 1.5, stagger: 1.4, ease: 'power2.out' }, 0.5)
      .to({}, { duration: 0.6 });
    return () => { if (time.current) time.current.textContent = '6:00'; };
  });

  return (
    <section className="section section--deep section--tide problem" id="problem" ref={ref}>
      <TideBand seaweed />
      <div className="pin">
        <div className="pin__sticky">
          <div className="pin__glow" aria-hidden="true" />
          <div className="rise" aria-hidden="true"><TideBand seaweed className="tide--rise" /></div>
          <div className="wrap">
            <div className="clock">
              <span className="clock__time" ref={time}>6:00</span>
              <div>
                <p className="eyebrow">01 · The problem</p>
                <h2 className="h2">It’s 6 a.m. Guests arrive at noon.</h2>
                <p className="muted">
                  Overnight, the tide brought something in: brown seaweed piled along the shore, and the smell of rotten eggs.{' '}
                  <em className="note">Dramatised scenario for illustration.</em>
                </p>
              </div>
            </div>
            <div className="cards cards--3">
              {HARMS.map(([icon, k, text]) => (
                <article className="card card--icon" data-glow key={k}>
                  <Icon name={icon} />
                  <h3 className="card__k">{k}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="wrap">
        <Reveal className="timeline-fact">
          <span className="big-num">2011</span>
          <p>Since 2011, large sargassum blooms have drifted across the Atlantic onto Caribbean shores. In Trinidad it lands mostly on the east coast; in Tobago the whole island is exposed. Even Store Bay, rarely affected before, has been inundated in the last two years.</p>
        </Reveal>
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
  const ref = useRef(null);

  // The two income streams start apart and slide together into one statement
  useScrollScene(ref, PIN_MQ, (el) => {
    const cards = el.querySelectorAll('.twice__card');
    gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: scrub(el) })
      .from(cards[0], { x: '-22vw', rotate: -7, opacity: 0.2, duration: 3 }, 0)
      .from(cards[1], { x: '22vw', rotate: 7, opacity: 0.2, duration: 3 }, 0)
      .from('.twice__plus', { scale: 0, rotate: -270, duration: 1.4, ease: 'back.out(2)' }, 2)
      .from('.twice__sum > span', { yPercent: 110, duration: 1.2, stagger: 0.5 }, 3.2)
      .to({}, { duration: 0.8 });
  });

  return (
    <section className="section model" id="model" ref={ref}>
      <WaveEdge />
      <div className="pin">
        <div className="pin__sticky">
          <div className="wrap">
            <p className="eyebrow">02 · The idea</p>
            <Heading>What if the seaweed was the raw material?</Heading>
            <div className="twice">
              <article className="twice__card" data-glow>
                <span className="twice__n">1</span>
                <img className="twice__art twice__art--sprig" src="./assets/sprig-cutout.webp" alt="" loading="lazy" />
                <h3>Paid to clear</h3>
                <p>Hotels and beach operators pay for planned, contracted clearing of their beaches, with a monthly report of tonnes removed and beach-clear days.</p>
                <p className="price">From <strong>TT$12,000</strong> per client per month <Draft /></p>
              </article>
              <div className="twice__plus" aria-hidden="true">+</div>
              <article className="twice__card" data-glow>
                <span className="twice__n">2</span>
                <img className="twice__art" src="./assets/products-cutout.webp" alt="" loading="lazy" />
                <h3>Paid to sell</h3>
                <p>The same seaweed becomes TideGold Liquid and TideGold Soil, sold to farmers, home gardeners, landscapers and agro-shops.</p>
                <p className="price"><strong>TT$60</strong> Liquid · <strong>TT$70</strong> Soil, wholesale <Draft /></p>
              </article>
            </div>
            <p className="twice__sum"><span>One resource.</span> <span className="gold">Paid twice.</span></p>
          </div>
        </div>
      </div>
      <div className="wrap">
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
  const ref = useRef(null);
  const list = useRef(null);

  useScrollScene(ref, { pinned: PIN_MQ, any: 'all' }, (el, { pinned }) => {
    const steps = list.current;
    const light = (upTo) => [...steps.children].forEach((li, i) => li.classList.toggle('is-lit', i <= upTo));

    if (pinned) {
      // Large screens: the six steps become a row of panels that slides sideways as the page scrolls
      const sticky = el.querySelector('.pin__sticky');
      gsap.to(steps, {
        x: () => -(steps.offsetWidth - sticky.clientWidth),
        ease: 'none',
        scrollTrigger: {
          ...scrub(el),
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            sticky.style.setProperty('--fill', self.progress.toFixed(3));
            light(Math.floor(self.progress * 5 + 1.3));
          },
        },
      });
      light(1);
      return undefined;
    }

    // Elsewhere: the connecting line fills, and steps light up, as the list scrolls through the screen
    const onScroll = () => {
      const r = steps.getBoundingClientRect();
      const vh = window.innerHeight;
      const fill = Math.min(1, Math.max(0, (vh * 0.82 - r.top) / (r.height * 0.4 + vh * 0.35)));
      steps.style.setProperty('--fill', fill.toFixed(3));
      light(fill >= 0.999 ? 5 : Math.floor(fill * 6 - 0.35));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  });

  return (
    <section className="section section--deep process" id="process" ref={ref}>
      <WaveEdge deep />
      <div className="pin">
        <div className="pin__sticky">
          <div className="wrap">
            <p className="eyebrow">03 · How it works</p>
            <Heading>Beach to bottle in six steps</Heading>
          </div>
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
          <div className="wrap"><div className="process__bar" aria-hidden="true"><i /></div></div>
        </div>
      </div>
      <div className="wrap">
        <Reveal className="tools">
          <h3>Tools, not hype</h3>
          <p>The technology is deliberately simple: satellite alerts and drone checks tell us where to send people, a dashboard plans crews, low-cost sensors watch temperature and moisture in the dryer and compost, and QR codes link each batch to its lab results. We don’t claim to predict exact landing spots. Technology supports the people doing the work.</p>
        </Reveal>
      </div>
    </section>
  );
}
