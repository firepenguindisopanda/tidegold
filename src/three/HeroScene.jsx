import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { EffectComposer, N8AO, Bloom, Vignette, ToneMapping, SMAA } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { assets } from './assets.js';
import { Bottle, SoilBag, Sprig } from './Products.jsx';
import { StudioLight, StoneSlab, Water, Motes } from './Stage.jsx';
import { lowPower } from '../lib/dims.js';
import { goldAt, heroScroll, invadeAt, lightAt, productsAt } from '../lib/heroScroll.js';
import { fallBackToStatic } from '../lib/mode.js';
import { clamp, lerp, rng, smooth, smoothstep } from '../lib/noise.js';


const BOTTLE_POS = [-1.02, 0, 0.42];
const BAG_POS = [0.55, 0, -0.12];

// One camera pose per chapter of the story (same order as CHAPTERS in sections/StoryStage.jsx).
// The camera always frames a box (halfW x halfH) around the target, so the same poses work on any screen shape.
const SPRIG_POS = [1.45, 0, 1.0];
const POSES = [
  // 0 hero: both products on the stone
  { tx: 0.12, ty: 1.06, tz: 0, az: -0.2, el: 0.1, halfW: 2.0, halfH: 1.5, spin: -0.16, bagSpin: -0.14 },
  // 1 the 6 a.m. clock: pulled back and low over the water as the seaweed drifts in
  { tx: 0.1, ty: 0.55, tz: 0, az: 0.28, el: 0.05, halfW: 3.3, halfH: 1.9, spin: -0.16, bagSpin: -0.14 },
  // 2 the three harms: looking down on the bare stone ringed by sargassum
  { tx: 0.3, ty: 0.05, tz: 0.7, az: -0.42, el: 0.44, halfW: 3.5, halfH: 2.0, spin: 0.2, bagSpin: 0 },
  // 3 the idea: close on the sprig lying on the stone
  { tx: SPRIG_POS[0] - 0.1, ty: 0.1, tz: SPRIG_POS[2], az: 0.4, el: 0.34, halfW: 0.95, halfH: 0.62, spin: 0.9, bagSpin: 0.5 },
  // 4 paid twice: the two products, risen out of the seaweed
  { tx: 0.1, ty: 1.02, tz: 0, az: 0.5, el: 0.2, halfW: 2.05, halfH: 1.5, spin: 0.55, bagSpin: 0.18 },
  // 5 the one-line summary: square-on and low, the hero shot
  { tx: 0.12, ty: 1.0, tz: 0, az: 0.02, el: 0.03, halfW: 2.3, halfH: 1.55, spin: 0.05, bagSpin: -0.04 },
  // 6 the six steps: a slow orbit starts here
  { tx: 0.1, ty: 1.0, tz: 0, az: -0.75, el: 0.17, halfW: 2.25, halfH: 1.5, spin: 0.3, bagSpin: -0.2 },
  // 7 tested and traceable: the back of the bottle
  { tx: BOTTLE_POS[0], ty: 0.92, tz: BOTTLE_POS[2], az: -0.3, el: 0.07, halfW: 0.7, halfH: 1.06, spin: Math.PI - 0.3, bagSpin: -0.12 },
];

function poseAt(s, out) {
  const i = Math.min(Math.floor(s), POSES.length - 2);
  const t = smooth(clamp(s - i, 0, 1));
  const a = POSES[i], b = POSES[i + 1];
  for (const k in a) out[k] = lerp(a[k], b[k], t);
  return out;
}

function Rig({ reduced, onReady }) {
  const { camera, size, gl, invalidate } = useThree();
  const bottle = useRef();
  const bag = useRef();
  const st = useRef({ s: 0, drag: 0, dragVel: 0, dragging: false, lastX: 0, px: 0, py: 0, tpx: 0, tpy: 0, frames: 0, intro: reduced ? 1 : 0, pose: {} });
  const look = useRef(new THREE.Vector3());

  // Layout: on wide screens the products sit right of the copy; on phones they sit in the upper half.
  const wide = smoothstep(0.8, 1.2, size.width / size.height);
  useLayoutEffect(() => {
    camera.setViewOffset(size.width, size.height, -lerp(0, 0.19, wide) * size.width, lerp(0.16, 0, wide) * size.height, size.width, size.height);
    return () => camera.clearViewOffset();
  }, [camera, size.width, size.height, wide]);

  // With reduced motion the scene only redraws when the page scrolls
  useEffect(() => {
    if (!reduced) return undefined;
    const redraw = () => invalidate();
    window.addEventListener('scroll', redraw, { passive: true });
    // a few extra frames at the start so lighting and reflections settle
    const timers = [0, 150, 500, 1200].map((ms) => setTimeout(redraw, ms));
    return () => {
      window.removeEventListener('scroll', redraw);
      timers.forEach(clearTimeout);
    };
  }, [reduced, invalidate]);

  // Drag to turn, plus a little pointer parallax on desktop
  useEffect(() => {
    const el = gl.domElement, s = st.current;
    const down = (e) => { s.dragging = true; s.lastX = e.clientX; el.setPointerCapture?.(e.pointerId); };
    const move = (e) => {
      if (!s.dragging) return;
      const dx = e.clientX - s.lastX; s.lastX = e.clientX;
      s.drag += dx * 0.01; s.dragVel = dx * 0.01;
    };
    const up = () => { s.dragging = false; };
    const hover = (e) => {
      if (e.pointerType !== 'mouse') return;
      s.tpx = e.clientX / window.innerWidth - 0.5; s.tpy = e.clientY / window.innerHeight - 0.5;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    window.addEventListener('pointermove', hover, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      window.removeEventListener('pointermove', hover);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const s = st.current;
    const dt = Math.min(delta, 0.05);
    const target = reduced ? 0 : heroScroll.s;
    s.s = reduced ? target : s.s + (target - s.s) * (1 - Math.exp(-dt * 4.5));
    heroScroll.live = s.s; // the rest of the scene (seaweed, light, dust) follows the same smoothed position
    const P = poseAt(s.s, s.pose);
    const t = reduced ? 0 : state.clock.elapsedTime;

    if (!s.dragging) {
      s.drag += s.dragVel; s.dragVel *= 0.92;
      if (!reduced) s.drag *= 1 - Math.min(1, dt * 1.1); // ease back to the composed view
    }
    if (!reduced) { s.px += (s.tpx - s.px) * 0.05; s.py += (s.tpy - s.py) * 0.05; }

    // fit the framed box to the part of the screen that is free of copy
    const aspect = size.width / size.height;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const fracW = lerp(0.9, 0.52, wide), fracH = lerp(0.5, 0.8, wide);
    // opening move: the camera starts further back and off to one side, then pushes in once the curtain lifts
    if (reduced) s.intro = 1;
    else if (heroScroll.opened) s.intro += (1 - s.intro) * (1 - Math.exp(-dt * 1.7));
    const back = 1 - s.intro;
    const dist = Math.max(P.halfW / (fracW * tanV * aspect), P.halfH / (fracH * tanV)) * (1 + back * 0.55);

    const hero = 1 - smooth(clamp(s.s, 0, 1));
    // during the six steps the camera keeps circling slowly, easing out as it leaves for the bottle close-up
    const orbit = heroScroll.beat === 6 && !reduced ? 0.85 * heroScroll.local * (1 - smooth(clamp(s.s - 6, 0, 1))) : 0;
    const az = P.az + orbit + s.px * 0.16 + Math.sin(t * 0.22) * 0.05 * hero - back * 0.55;
    const el = P.el - s.py * 0.07 + Math.sin(t * 0.17 + 1) * 0.012;
    camera.position.set(
      P.tx + dist * Math.sin(az) * Math.cos(el),
      P.ty + dist * Math.sin(el),
      P.tz + dist * Math.cos(az) * Math.cos(el)
    );
    look.current.set(P.tx, P.ty, P.tz);
    camera.lookAt(look.current);

    // The products sink away while the story shows the problem, then rise back, turning, for "paid twice"
    const shown = productsAt(s.s);
    const grow = shown * shown * (3 - 2 * shown);
    [[bottle.current, P.spin + s.drag, 2.6], [bag.current, P.bagSpin + s.drag * 0.35, -1.9]].forEach(([obj, turn, twirl]) => {
      if (!obj) return;
      obj.visible = shown > 0.01;
      obj.scale.setScalar(Math.max(0.001, grow));
      obj.position.y = -(1 - grow) * 0.35;
      obj.rotation.y = turn + (1 - grow) * twirl;
    });

    if (s.frames < 2) { performance.mark(`tg:frame-${s.frames + 1}`); if (++s.frames === 2) onReady?.(); }
  });

  return (
    <>
      <Bottle ref={bottle} position={BOTTLE_POS} />
      <SoilBag ref={bag} position={BAG_POS} />
    </>
  );
}

// Quality levels. Every device starts at medium; it then steps up (not on phones) or down by itself to hold
// a smooth frame rate. Every level keeps some anti-aliasing so thin shapes (sprigs, stone edges) stay clean.
// `pixels` is how many pixels the scene may draw: a small phone screen then gets a sharp picture for the
// same cost as a softer one on a large monitor.
const TIERS = {
  high: { pixels: 4.2e6, ao: true, msaa: 4, reflect: 1024 },
  medium: { pixels: 2.2e6, ao: false, msaa: 4, reflect: 512 },
  low: { pixels: 1.0e6, ao: false, msaa: 0, reflect: 0 },
};

function useScreenArea() {
  const [area, setArea] = useState(() => window.innerWidth * window.innerHeight);
  useEffect(() => {
    const onResize = () => setArea(window.innerWidth * window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return area;
}
const ORDER = ['high', 'medium', 'low'];

// Graphics built into the processor, e.g. "AMD Radeon(TM) Graphics" or "Intel(R) UHD Graphics 620" (not Intel Arc cards)
function integratedGraphics(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  return /radeon(\(tm\))? graphics|radeon(\(tm\))? vega \d+ graphics|intel.*\b(u?hd|iris)\b/i.test(name);
}
const forced = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('quality') : null;

// Sargassum mats that drift in from open water while the story shows the problem, then drift away again
function Invasion({ count }) {
  const group = useRef();
  const mats = useMemo(() => {
    const rnd = rng(77);
    return Array.from({ length: count }, (_, i) => {
      const angle = -2.0 + (i / (count - 1)) * 4.0 + (rnd() - 0.5) * 0.3; // spread around the camera side of the stone
      const near = 3.1 + rnd() * 3.2;
      return { angle, near, far: near + 9 + rnd() * 5, turn: rnd() * 6.28, size: 1.5 + rnd() * 1.1, phase: rnd() * 6.28, lag: rnd() * 0.25 };
    });
  }, [count]);
  useFrame((state) => {
    if (!group.current) return;
    const v = invadeAt(heroScroll.live);
    group.current.visible = v > 0.002;
    if (!group.current.visible) return;
    const t = state.clock.elapsedTime;
    group.current.children.forEach((obj, i) => {
      const m = mats[i];
      const r = lerp(m.far, m.near, smooth(clamp(v * (1 + m.lag) - m.lag * 0.5, 0, 1)));
      obj.position.set(0.15 + r * Math.sin(m.angle), -0.735 + Math.sin(t * 0.7 + m.phase) * 0.012, 0.1 + r * Math.cos(m.angle));
      obj.rotation.y = m.turn + Math.sin(t * 0.2 + m.phase) * 0.25;
    });
  });
  return (
    <group ref={group} visible={false}>
      {mats.map((m, i) => <Sprig key={i} far seed={1500 + i * 37} scale={m.size} />)}
    </group>
  );
}

// Dawn to noon and back to the studio look: scales the scene's lights along the story, and lifts the glow
// when the gold dust swirls.
function Mood({ bloom }) {
  const { scene } = useThree();
  const lights = useRef(null);
  useFrame(() => {
    if (!lights.current) {
      const found = [];
      scene.traverse((o) => { if (o.isLight) found.push([o, o.intensity]); });
      if (!found.length) return;
      lights.current = found;
    }
    const s = heroScroll.live;
    const level = lightAt(s);
    lights.current.forEach(([light, base]) => { light.intensity = base * level; });
    scene.environmentIntensity = 1.1 * level;
    if (bloom.current) bloom.current.intensity = 0.32 + 1.1 * goldAt(s);
  });
  return null;
}

// At the lowest quality level, if the picture still cannot hold about 25 frames a second for several
// seconds, the page reloads as its static version.
function SlowGuard() {
  const run = useRef({ t: 0, frames: 0, bad: 0 });
  useFrame((_, delta) => {
    const r = run.current;
    if (delta > 1) return; // the tab was in the background
    r.t += delta; r.frames += 1;
    if (r.t < 3) return;
    r.bad = r.frames / r.t < 25 ? r.bad + 1 : 0;
    r.t = 0; r.frames = 0;
    if (r.bad >= 2) fallBackToStatic();
  });
  return null;
}

function Effects({ q, bloom }) {
  return (
    <EffectComposer multisampling={q.msaa}>
      {q.ao && <N8AO aoRadius={0.55} intensity={2.4} distanceFalloff={0.7} quality="medium" halfRes />}
      <Bloom ref={bloom} mipmapBlur intensity={0.32} luminanceThreshold={0.92} luminanceSmoothing={0.25} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.22} darkness={0.6} />
      {!q.msaa && <SMAA />}
    </EffectComposer>
  );
}

export default function HeroScene({ active, reduced, onReady, onError }) {
  const [tier, setTier] = useState(() => (TIERS[forced] ? forced : 'medium'));
  const [settled, setSettled] = useState(false);
  const [watching, setWatching] = useState(false); // frame-rate checks start once loading hitches are over
  const q = TIERS[tier];
  const maxDpr = Math.max(1, Math.sqrt(q.pixels / useScreenArea()));
  const ready = useRef(null);
  const bloom = useRef(null);
  useEffect(() => () => clearTimeout(ready.current), []);
  const handleReady = () => {
    onReady?.();
    ready.current = setTimeout(() => setWatching(true), 2500);
  };
  // `ceiling` is the best level allowed (an index into ORDER). Phones and integrated graphics never go above
  // medium (they can touch 60 there, then drop to 30 on high), and a level
  // that turned out too slow is never tried again, so the scene cannot bounce between two levels.
  const ceiling = useRef(lowPower ? 1 : 0);
  const stepUp = () => setTier((t) => ORDER[Math.max(ORDER.indexOf(t) - 1, ceiling.current)]);
  const stepDown = () => setTier((t) => {
    const i = Math.min(ORDER.indexOf(t) + 1, ORDER.length - 1);
    ceiling.current = Math.max(ceiling.current, i);
    return ORDER[i];
  });
  return (
    <Canvas
      className="stage__canvas"
      shadows
      dpr={[1, maxDpr]}
      frameloop={!active ? 'never' : reduced ? 'demand' : 'always'}
      camera={{ fov: 28, near: 0.1, far: 90, position: [0, 1.6, 10] }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      fallback={null}
      onCreated={({ gl, scene }) => {
        if (integratedGraphics(gl.getContext())) ceiling.current = Math.max(ceiling.current, 1);
        performance.mark('tg:canvas-created'); // marks show up in the browser's Performance panel
        scene.background = assets.backdrop;
        gl.domElement.addEventListener('webglcontextlost', () => onError?.(), { once: true });
      }}
      aria-hidden="true"
    >
      {watching && !forced && !reduced && !settled && (
        <PerformanceMonitor
          bounds={() => [45, 57]}
          flipflops={2}
          onIncline={stepUp}
          onDecline={stepDown}
          onFallback={() => setSettled(true)}
        />
      )}
      <fogExp2 attach="fog" args={['#001b1c', 0.034]} />
      <StudioLight />
      <StoneSlab />
      <Rig reduced={reduced} onReady={handleReady} />
      {!reduced && <Invasion count={lowPower ? 7 : 12} />}
      {!reduced && <Mood bloom={bloom} />}
      {watching && tier === 'low' && !forced && !reduced && <SlowGuard />}
      {/* sprigs lie flat: one on the stone as in the product photo, two adrift on the water */}
      <Sprig seed={1000} position={[1.45, 0, 1.0]} rotation={[0, 0.25, 0]} scale={1.3} />
      <Sprig far seed={1231} position={[4.6, -0.74, -2.4]} rotation={[0, 2.2, 0]} scale={1.7} />
      <Sprig far seed={1385} position={[-6.6, -0.74, -5.2]} rotation={[0, -0.8, 0]} scale={1.5} />
      <Water animate={!reduced} reflect={q.reflect} />
      <Motes animate={!reduced} count={lowPower ? 160 : 320} />
      <Effects q={q} bloom={bloom} />
    </Canvas>
  );
}
