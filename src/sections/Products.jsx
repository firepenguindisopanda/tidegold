import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import Reveal from '../components/Reveal.jsx';
import Heading from '../components/Heading.jsx';
import { WaveEdge } from '../components/Waves.jsx';
import { gsap, MOTION_MQ, useScrollScene } from '../lib/motion.js';
import { STATIC } from '../lib/mode.js';
import SceneBoundary from '../components/SceneBoundary.jsx';
import { drawMockQR } from '../lib/mockQR.js';
import { hasWebGL, useFontsReady, useInView, useReducedMotion } from '../hooks/index.js';

const ProductViewer = lazy(() => import('../three/ProductViewer.jsx'));

const PRODUCTS = [
  { id: 'liquid', name: 'Liquid', size: '1 L' },
  { id: 'soil', name: 'Soil', size: '20 kg' },
];
const draft = (text) => <>{text} <span className="draft">Draft</span></>;
// One row per line of the comparison: label, then the Liquid and Soil values
const ROWS = [
  ['What it is', 'A seaweed-based plant tonic', 'A composted sargassum soil conditioner'],
  ['Intended to', 'Support plant growth and soil health', 'Improve moisture retention for above-ground crops and gardens'],
  ['Wholesale', draft('TT$60'), draft('TT$70')],
  ['Retail', draft('about TT$85'), 'Not listed'],
  ['Evidence', 'Benefits to be confirmed through trials', 'To be confirmed through trials'],
];

function Showcase() {
  const reduced = useReducedMotion();
  const fontsReady = useFontsReady();
  const [ref, inView] = useInView({ rootMargin: '200px' });
  const [seen, setSeen] = useState(false);
  const [product, setProduct] = useState('liquid');
  const [failed, setFailed] = useState(() => STATIC || !hasWebGL()); // the static page shows the photo instead
  useEffect(() => { if (inView) setSeen(true); }, [inView]);
  // Build the viewer in a quiet moment after the hero has loaded, so scrolling down to it does not stall
  useEffect(() => {
    let idle;
    const later = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const warm = () => { idle = later(() => setSeen(true), { timeout: 4000 }); };
    window.addEventListener('tg:hero-settled', warm, { once: true });
    return () => { window.removeEventListener('tg:hero-settled', warm); if (idle) cancel(idle); };
  }, []);

  const still = <img className="viewer__still" src="./assets/tidegold-products-sm.jpg" alt="" />;
  return (
    <div className="showcase">
      <Reveal className="viewer">
        <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
          {failed ? still : seen && fontsReady && (
            <SceneBoundary onError={() => setFailed(true)} fallback={still}>
              <Suspense fallback={null}>
                <ProductViewer product={product} active={inView} reduced={reduced} />
              </Suspense>
            </SceneBoundary>
          )}
        </div>
        {!failed && (
          <div className="seg" role="group" aria-label="Product shown in 3D">
            {PRODUCTS.map((p) => (
              <button type="button" key={p.id} aria-pressed={product === p.id} onClick={() => setProduct(p.id)}>
                <span className="sr-only">Show TideGold </span>{p.name}
              </button>
            ))}
          </div>
        )}
        <div className="viewer__meta">
          <span><span className="tag">3D concept</span>Not a real product photo.</span>
          {!failed && <span className="viewer__hint" aria-hidden="true">Drag to turn</span>}
        </div>
      </Reveal>

      <Reveal className="compare-wrap">
        <table className={`compare is-${product}`}>
          <caption className="sr-only">TideGold Liquid and TideGold Soil compared</caption>
          <thead>
            <tr>
              <td />
              {PRODUCTS.map((p) => (
                <th scope="col" key={p.id}>
                  <span className="compare__name">TideGold <span>{p.name}</span></span>
                  <span className="compare__size">{p.size}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, liquid, soil]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td data-label={label}>{liquid}</td>
                <td data-label={label}>{soil}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Reveal>
    </div>
  );
}

function BatchCard() {
  const reduced = useReducedMotion();
  const [viewRef, inView] = useInView({ once: true, threshold: 0.9 });
  const auto = useRef(false);
  const canvas = useRef(null);
  const timers = useRef([]);
  const [open, setOpen] = useState(false);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    drawMockQR(c.getContext('2d'), 0, 0, c.width, 1234);
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const toggle = () => {
    timers.current.forEach(clearTimeout);
    if (open) { setOpen(false); setScanning(false); return; }
    if (reduced) { setOpen(true); return; }
    setScanning(true);
    timers.current = [setTimeout(() => setOpen(true), 900), setTimeout(() => setScanning(false), 1900)];
  };

  // the card scans itself once, the first time it is fully on screen
  useEffect(() => {
    if (!inView || auto.current) return;
    auto.current = true;
    if (!open) toggle();
  }, [inView]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <button ref={viewRef} className={`qr-card ${scanning ? 'is-scanning' : ''}`} type="button" aria-expanded={open} aria-controls="qrDetails" onClick={toggle}>
      <span className="qr-card__stamp">Mock-up</span>
      <span className="qr-card__top">
        <canvas className="qr-card__code" ref={canvas} width="232" height="232" aria-hidden="true" />
        <span className="qr-card__id">
          <span className="qr-card__brand">TIDEGOLD · BATCH RECORD</span>
          <span className="qr-card__batch">Batch TG-L-0000</span>
          <span className="qr-card__tap">Tap to scan</span>
        </span>
      </span>
      <span className="qr-card__scan" aria-hidden="true" />
      <span className="qr-card__details" id="qrDetails">
        <span className="row"><span>Product</span><span>TideGold Liquid, 1 L</span></span>
        <span className="row"><span>Beach</span><span>Client beach, Tobago (example)</span></span>
        <span className="row"><span>Harvest date</span><span>DD / MM / YYYY (example)</span></span>
        <span className="row"><span>Lab test</span><span>Arsenic + heavy metals: result shown here</span></span>
        <span className="row"><span>Release rule</span><span>Sold only if below safe limits</span></span>
      </span>
      <span className="qr-card__foot">Illustrative mock-up. Not a working QR code and not real test data.</span>
    </button>
  );
}

export default function Products() {
  const ref = useRef(null);
  // the wide product photo eases out of a slight zoom as it crosses the screen
  useScrollScene(ref, MOTION_MQ, () => {
    gsap.fromTo('.hero-shot img', { scale: 1.18, yPercent: -5 }, { scale: 1, yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.hero-shot', start: 'top bottom', end: 'bottom top', scrub: 0.4 } });
  });
  return (
    <section className="section" id="products" ref={ref}>
      <WaveEdge />
      <div className="wrap">
        <Reveal as="p" className="eyebrow">04 · The products</Reveal>
        <Heading>Two proposed products</Heading>

        <Showcase />

        <Reveal as="figure" className="hero-shot">
          <img
            src="./assets/tidegold-products.jpg"
            srcSet="./assets/tidegold-products-sm.jpg 768w, ./assets/tidegold-products.jpg 1536w"
            sizes="(max-width: 1100px) 100vw, 1100px"
            alt="Concept mockup of a teal TideGold Liquid bottle with a gold label next to a kraft-paper TideGold Soil bag, on a sandstone block with a sprig of golden sargassum."
            loading="lazy"
            width="1536"
            height="1024"
          />
          <figcaption><span className="tag">Concept mockup</span> Packaging designs are illustrations, not finished products.</figcaption>
        </Reveal>

        <Reveal className="safety" role="note">
          <strong>Not for root vegetables yet.</strong>
          One study found radishes grown in sargassum compost exceeded safe limits for arsenic and cadmium (Haye et al., 2025). TideGold would not sell for root vegetables unless its own trials show it is safe. The products are not certified, not marketed as organic, and not proven to improve yields.
        </Reveal>

        <Reveal className="batch">
          <div className="batch__copy">
            <p className="eyebrow">Batch traceability</p>
            <h3 className="h3">Scan it. See where it came from.</h3>
            <p className="muted">Every batch would get a QR code linked to its beach, harvest date and laboratory result. Only batches below safe limits are sold. Tap the card to see what a scan could show.</p>
          </div>
          <BatchCard />
        </Reveal>
      </div>
    </section>
  );
}
