import { useInView } from '../hooks/index.js';
import { rng } from '../lib/noise.js';

const W = 1440;

// A wavy line across the full width. `periods` whole waves fit exactly, so two copies tile seamlessly.
function wave(y, amp, periods, phase = 0, copies = 1) {
  const pts = [];
  const N = 72 * copies;
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * W * copies;
    pts.push(`${x.toFixed(1)},${(y + amp * Math.sin((x / W) * periods * Math.PI * 2 + phase)).toFixed(1)}`);
  }
  return pts;
}
const fillPath = (pts, bottom, copies = 1) => `M${pts.join(' L')} L${W * copies},${bottom} L0,${bottom} Z`;
const linePath = (pts) => `M${pts.join(' L')}`;

// The wave edge from the packaging, used where one section meets the next.
// It sits at the top of a section and is filled with that section's own background colour.
const EDGE = wave(34, 13, 1.5, 0.9);
export function WaveEdge({ deep = false }) {
  return (
    <svg className={`wave-edge ${deep ? 'wave-edge--deep' : ''}`} viewBox={`0 0 ${W} 60`} preserveAspectRatio="none" aria-hidden="true">
      <path className="wave-edge__fill" d={fillPath(EDGE, 61)} />
      <path className="wave-edge__line" d={linePath(EDGE)} />
    </svg>
  );
}

// A drifting wave crest that sits on top of a block of water (used by the opening curtain)
const CREST = wave(30, 12, 2, 0, 2);
export function Crest({ className = '' }) {
  return (
    <svg className={`crest ${className}`} viewBox={`0 0 ${W * 2} 60`} preserveAspectRatio="none" aria-hidden="true">
      <path d={fillPath(CREST, 61, 2)} />
    </svg>
  );
}

// Drifting clumps of sargassum: small blades and air bladders, placed with a fixed seed.
function mats(seed, count) {
  const rnd = rng(seed);
  return Array.from({ length: count }, (_, m) => {
    const cx = ((m + 0.2 + rnd() * 0.6) / count) * W, n = 9 + Math.floor(rnd() * 9), spread = 34 + rnd() * 46;
    const bits = Array.from({ length: n }, () => {
      const x = (rnd() - 0.5) * 2 * spread, y = (rnd() - 0.5) * 9 - Math.abs(x) * 0.02;
      return { x, y, r: 2.2 + rnd() * 3.2, berry: rnd() > 0.62, a: (rnd() - 0.5) * 60, tone: Math.floor(rnd() * 3) };
    });
    return { cx, bits, delay: -(rnd() * 6).toFixed(2), dur: (5 + rnd() * 3).toFixed(2) };
  });
}
const TONES = ['#b8730f', '#8f5a12', '#d08a1c'];

// A strip of slow sea. With `seaweed` it carries sargassum mats (the problem); without, the water is clear (the close).
export function TideBand({ seaweed = false, className = '' }) {
  const [ref, inView] = useInView({ rootMargin: '120px' });
  const layers = [
    { y: 62, amp: 9, periods: 2, phase: 0.4, dur: 46, fill: '#0a5a54', op: 0.55 },
    { y: 84, amp: 11, periods: 3, phase: 2.1, dur: 34, fill: '#06433f', op: 0.8 },
    { y: 110, amp: 8, periods: 2, phase: 4.0, dur: 26, fill: 'var(--tide-front, #001f20)', op: 1 },
  ];
  const clumps = seaweed ? [mats(7, 5), mats(19, 4)] : [];
  return (
    <div ref={ref} className={`tide ${inView ? '' : 'is-paused'} ${className}`} aria-hidden="true">
      <svg viewBox={`0 0 ${W} 150`} preserveAspectRatio="xMidYMax slice">
        {layers.map((l, i) => (
          <g key={l.y}>
            <g className="tide__layer" style={{ animationDuration: `${l.dur}s` }}>
              <path d={fillPath(wave(l.y, l.amp, l.periods, l.phase, 2), 151, 2)} fill={l.fill} opacity={l.op} />
              {i === 1 && <path d={linePath(wave(l.y, l.amp, l.periods, l.phase, 2))} className="tide__glint" />}
              {/* mats ride on the back two waves, so the front wave laps over them */}
              {clumps[i]?.concat(clumps[i].map((c) => ({ ...c, cx: c.cx + W }))).map((c, k) => (
                <g key={k} transform={`translate(${c.cx.toFixed(1)} ${(l.y + l.amp * Math.sin((c.cx / W) * l.periods * Math.PI * 2 + l.phase) + 2).toFixed(1)})`}>
                  <g className="tide__mat" style={{ animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}>
                    {c.bits.map((b, j) => (b.berry
                      ? <circle key={j} cx={b.x.toFixed(1)} cy={b.y.toFixed(1)} r={(b.r * 0.8).toFixed(1)} fill="#f2a516" />
                      : <ellipse key={j} cx={b.x.toFixed(1)} cy={b.y.toFixed(1)} rx={(b.r * 2.4).toFixed(1)} ry={(b.r * 0.7).toFixed(1)} fill={TONES[b.tone]} transform={`rotate(${b.a.toFixed(0)} ${b.x.toFixed(1)} ${b.y.toFixed(1)})`} />))}
                  </g>
                </g>
              ))}
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
