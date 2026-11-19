// Procedural textures drawn on canvas: the bottle label, the bag artwork and the backdrop.
// Each function returns a canvas; canvasTexture() wraps it for Three.js.
import * as THREE from 'three';
import { C } from './palette.js';
import { BAG } from './dims.js';
import { rng, clamp } from './noise.js';
import { drawMockQR } from './mockQR.js';

const TAU = Math.PI * 2;
const FONT = 'Montserrat, "Outfit Variable", system-ui, sans-serif';

// wrapAround: repeat only horizontally, for labels that wrap a cylinder
export function canvasTexture(canvas, { srgb = true, repeat = null, anisotropy = 8, wrapAround = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = anisotropy;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    if (!wrapAround) t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w); c.height = Math.round(h);
  return [c, c.getContext('2d'), c.width, c.height];
}

// Centred text with manual letter spacing, optionally fitted to a width
function spaced(ctx, text, x, y, spacing, fitWidth) {
  const chars = [...text];
  let widths = chars.map((ch) => ctx.measureText(ch).width);
  let total = widths.reduce((s, w) => s + w, 0) + spacing * (chars.length - 1);
  ctx.save();
  ctx.translate(x, y);
  if (fitWidth) { const k = fitWidth / total; ctx.scale(k, k); }
  let cx = -total / 2;
  ctx.textAlign = 'left';
  chars.forEach((ch, i) => { ctx.fillText(ch, cx, 0); cx += widths[i] + spacing; });
  ctx.restore();
}

function goldGradient(ctx, x0, x1) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, C.goldDeep); g.addColorStop(0.25, C.gold); g.addColorStop(0.5, C.goldHi);
  g.addColorStop(0.75, C.gold); g.addColorStop(1, C.goldDeep);
  return g;
}

// Fill the band between two curves y0(x) and y1(x)
function band(ctx, W, y0, y1, x0 = 0, x1 = W, step = 6) {
  ctx.beginPath();
  for (let x = x0; x <= x1; x += step) ctx.lineTo(x, y0(x));
  for (let x = x1; x >= x0; x -= step) ctx.lineTo(x, y1(x));
  ctx.closePath();
  ctx.fill();
}

/* ---------- Bottle label: gold band with a wave edge, foil swoosh, QR on the back ---------- */
const LABEL_W = 2048, LABEL_H = 664;
const labelEdge = (x) => LABEL_H * 0.75 - LABEL_H * 0.05 * Math.sin((x / LABEL_W - 0.5) * TAU * 2 + 0.9);
const labelLine = (x) => labelEdge(x) + LABEL_H * (0.075 + 0.03 * Math.sin((x / LABEL_W - 0.5) * TAU * 2 - 0.4));
const labelLineW = (x) => LABEL_H * (0.016 + 0.012 * Math.cos((x / LABEL_W - 0.5) * TAU * 2 + 0.3));

// The photo strip (public/textures/bottle-photo.webp) covers the middle 150 degrees of the label and is
// solid over the middle 120; these must match BOTTLE_PHOTO in scripts/bake-textures.mjs.
const PHOTO_W = (150 / 360) * LABEL_W, PHOTO_SOLID = (116 / 360) * LABEL_W;
// Where the photo's label starts and where its gold band ends at each side, as shares of the label's
// height (`npm run textures` prints these). The drawn artwork on the back is lined up with them.
const PHOTO_LABEL = { top: 0.0437, edgeLeft: 0.7575, edgeRight: 0.6446 };
const photoEdge = (x) => {
  const uR = 0.5 + PHOTO_SOLID / 2 / LABEL_W, span = 1 - PHOTO_SOLID / LABEL_W;
  const d = clamp((((x / LABEL_W - uR) % 1) + 1) % 1 / span, 0, 1); // 0 at the photo's right side, 1 back round at its left
  return LABEL_H * (PHOTO_LABEL.edgeRight + (PHOTO_LABEL.edgeLeft - PHOTO_LABEL.edgeRight) * (0.5 - 0.5 * Math.cos(Math.PI * d)));
};

// `photo` (optional) is the label cut from TideGold.png; it replaces the drawn artwork on the front.
export function bottleLabel(photo = null) {
  const [c, ctx, W, H] = makeCanvas(LABEL_W, LABEL_H);
  // gold band
  const lg = ctx.createLinearGradient(0, 0, 0, H * 0.8);
  lg.addColorStop(0, '#f8c549'); lg.addColorStop(0.5, '#efa926'); lg.addColorStop(1, '#dc9015');
  ctx.fillStyle = lg;
  const edge = photo ? photoEdge : labelEdge;
  band(ctx, W, () => (photo ? PHOTO_LABEL.top * H : 0), edge);
  // lighter highlight just inside the wave edge
  ctx.fillStyle = 'rgba(255, 226, 150, 0.85)';
  band(ctx, W, (x) => edge(x) - H * 0.03, edge);
  // foil swoosh line on the teal below (the photo brings its own)
  ctx.fillStyle = photo ? 'rgba(0,0,0,0)' : goldGradient(ctx, 0, W / 2);
  band(ctx, W / 2, (x) => labelLine(x) - labelLineW(x), (x) => labelLine(x) + labelLineW(x), 0, W / 2);
  ctx.fillStyle = photo ? 'rgba(0,0,0,0)' : goldGradient(ctx, W / 2, W);
  band(ctx, W, (x) => labelLine(x) - labelLineW(x), (x) => labelLine(x) + labelLineW(x), W / 2, W);

  // front
  ctx.fillStyle = '#06403d'; ctx.textBaseline = 'alphabetic';
  ctx.font = `800 150px ${FONT}`;
  spaced(ctx, 'TIDEGOLD', W / 2, H * 0.4, 0, 590);
  ctx.font = `600 60px ${FONT}`;
  spaced(ctx, 'LIQUID', W / 2, H * 0.55, 20, 270);
  ctx.font = `700 24px ${FONT}`;
  spaced(ctx, '1 L  ·  PLANT TONIC', W / 2, H * 0.635, 5);

  // back: mock QR and traceability text, drawn at both edges so it wraps
  [0, W].forEach((cx) => {
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.roundRect(cx - 290, 60, 262, 262, 18); ctx.fill();
    drawMockQR(ctx, cx - 277, 73, 236, 99);
    ctx.fillStyle = '#06403d'; ctx.textAlign = 'left';
    ctx.font = `800 36px ${FONT}`; ctx.fillText('SCAN THE', cx + 6, 112); ctx.fillText('BATCH', cx + 6, 154);
    ctx.font = `500 25px ${FONT}`;
    ctx.fillText('Beach · Date', cx + 6, 206);
    ctx.fillText('Lab result: arsenic', cx + 6, 240);
    ctx.fillText('+ heavy metals', cx + 6, 274);
    ctx.font = `700 21px ${FONT}`; ctx.fillStyle = '#8a4f04';
    ctx.fillText('CONCEPT MOCKUP', cx + 6, 318);
  });
  if (photo) {
    ctx.clearRect(W / 2 - PHOTO_SOLID / 2, 0, PHOTO_SOLID, H);
    ctx.drawImage(photo, W / 2 - PHOTO_W / 2, 0, PHOTO_W, H);
  }
  return c;
}

// G = roughness, B = metalness. Foil parts are metal, the rest is satin print.
export function bottleLabelFoil(photo = false) {
  const [c, ctx, W, H] = makeCanvas(LABEL_W / 2, LABEL_H / 2);
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = 'rgb(0, 118, 0)';
  ctx.fillRect(0, 0, LABEL_W, LABEL_H);
  ctx.fillStyle = 'rgb(0, 80, 120)';
  band(ctx, LABEL_W, (x) => labelEdge(x) - LABEL_H * 0.03, labelEdge);
  band(ctx, LABEL_W, (x) => labelLine(x) - labelLineW(x), (x) => labelLine(x) + labelLineW(x));
  if (photo) { // with the photo label everything is plain satin print: its foil lines are in different places
    ctx.fillStyle = 'rgb(0, 118, 0)';
    ctx.fillRect(0, 0, LABEL_W, LABEL_H);
  }
  return c;
}

/* ---------- Soil bag: one atlas wrapped around the whole bag ---------- */
// u = 0 is the back seam, u = 0.5 is the centre of the front face.
const bagEdge = (u, H) => H * (0.7 - 0.127 * Math.sin((u - 0.5) * TAU));

// `photo` (optional) is the bag's front cut from TideGold.png; it is painted over the front face.
export function bagAtlas(scale = 1, photo = null) {
  const W0 = 4096 * scale;
  const [c, ctx, W, H] = makeCanvas(W0, W0 * (BAG.H / BAG.P));
  const ppu = W / BAG.P; // pixels per scene unit
  const k = W / 4096;
  const rnd = rng(42);

  // kraft paper
  ctx.fillStyle = '#d6a36a'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * W, y = rnd() * H, r = (200 + rnd() * 500) * k;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const warm = rnd() > 0.5;
    g.addColorStop(0, warm ? 'rgba(238, 196, 140, 0.20)' : 'rgba(150, 100, 50, 0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const fibres = Math.round(52000 * scale * scale);
  for (let i = 0; i < fibres; i++) {
    const a = 0.03 + rnd() * 0.1;
    ctx.fillStyle = rnd() > 0.5 ? `rgba(110, 66, 24, ${a})` : `rgba(255, 236, 204, ${a})`;
    const len = (2 + rnd() * 16) * k;
    ctx.fillRect(rnd() * W, rnd() * H, rnd() > 0.3 ? len : 1.5 * k, rnd() > 0.3 ? 1.5 * k : len * 0.5);
  }

  // teal wave + gold swooshes (wraps the whole bag)
  const edge = (x) => bagEdge(x / W, H);
  ctx.fillStyle = '#064844';
  band(ctx, W, edge, () => H);
  const thick = (x) => { const u = x / W; return H * (0.006 + 0.05 * Math.exp(-(((u - 0.57) / 0.11) ** 2))); };
  ctx.fillStyle = goldGradient(ctx, W * 0.3, W * 0.72);
  band(ctx, W, (x) => edge(x) - thick(x), (x) => edge(x) + H * 0.002);
  const line2 = (x) => { const u = x / W; return edge(x) + H * (0.022 + 0.085 * clamp((0.66 - u) / 0.34, 0, 1) ** 1.5); };
  const line2w = (x) => { const u = x / W; return H * 0.007 * clamp(1 - Math.abs(u - 0.5) / 0.19, 0, 1) ** 0.5; };
  ctx.fillStyle = goldGradient(ctx, W * 0.3, W * 0.7);
  band(ctx, W, (x) => line2(x) - line2w(x), (x) => line2(x) + line2w(x), W * 0.31, W * 0.69);
  // print sits on paper: let a little grain show through the teal
  for (let i = 0; i < fibres * 0.25; i++) {
    const x = rnd() * W, y = H * 0.55 + rnd() * H * 0.45;
    if (y < edge(x)) continue;
    ctx.fillStyle = `rgba(190, 220, 200, ${0.02 + rnd() * 0.05})`;
    ctx.fillRect(x, y, (2 + rnd() * 10) * k, 1.5 * k);
  }

  // front print
  ctx.fillStyle = '#0a403d'; ctx.textBaseline = 'alphabetic';
  ctx.font = `800 ${220 * k}px ${FONT}`;
  spaced(ctx, 'TIDEGOLD', W / 2, H * 0.42, 0, 1.32 * ppu);
  ctx.font = `600 ${100 * k}px ${FONT}`;
  spaced(ctx, 'SOIL', W / 2, H * 0.515, 44 * k, 0.5 * ppu);
  ctx.fillStyle = 'rgba(246, 236, 217, 0.88)';
  ctx.font = `600 ${44 * k}px ${FONT}`;
  spaced(ctx, '20 kg  ·  SOIL CONDITIONER', W / 2, H * 0.935, 6 * k);

  // back print + back seam
  [0, W].forEach((cx) => {
    ctx.fillStyle = '#0a403d';
    ctx.font = `700 ${58 * k}px ${FONT}`;
    spaced(ctx, 'CONCEPT MOCKUP', cx, H * 0.36, 6 * k);
    ctx.font = `500 ${36 * k}px ${FONT}`;
    spaced(ctx, 'Not for root vegetables', cx, H * 0.4, 0);
    spaced(ctx, 'until trials show it is safe', cx, H * 0.43, 0);
    const g = ctx.createLinearGradient(cx - 26 * k, 0, cx + 26 * k, 0);
    g.addColorStop(0, 'rgba(90,50,15,0)'); g.addColorStop(0.5, 'rgba(90,50,15,0.3)'); g.addColorStop(1, 'rgba(90,50,15,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 26 * k, 0, 52 * k, H);
  });

  // top seal: crimp shading + stitch line
  const sealH = H * 0.1;
  const sg = ctx.createLinearGradient(0, 0, 0, sealH);
  sg.addColorStop(0, 'rgba(110, 66, 24, 0.26)'); sg.addColorStop(0.85, 'rgba(110, 66, 24, 0.14)'); sg.addColorStop(1, 'rgba(60, 30, 5, 0.3)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, sealH);
  ctx.fillStyle = 'rgba(80, 45, 12, 0.10)';
  for (let y = 4 * k; y < sealH; y += 9 * k) ctx.fillRect(0, y, W, 3 * k);
  ctx.fillStyle = 'rgba(255, 244, 222, 0.8)';
  for (let x = 10 * k; x < W; x += 30 * k) ctx.fillRect(x, sealH * 0.62, 17 * k, 4 * k);

  if (photo) {
    const fw = (BAG.W / BAG.P) * W; // the front face is BAG.W wide, centred on u = 0.5
    ctx.drawImage(photo, W / 2 - fw / 2, 0, fw, H);
  }
  return c;
}

// The crumpled-paper, sandstone and water textures are baked to image files: see scripts/bake-textures.mjs.

/* ---------- Backdrop and particles ---------- */
export function backdrop() {
  const [c, g, W, H] = makeCanvas(1024, 1024);
  g.fillStyle = C.deep; g.fillRect(0, 0, W, H);
  let rg = g.createRadialGradient(640, 430, 40, 640, 430, 720);
  rg.addColorStop(0, '#06534d'); rg.addColorStop(0.5, C.backdrop); rg.addColorStop(1, '#001718');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  rg = g.createRadialGradient(30, 110, 10, 30, 110, 540);
  rg.addColorStop(0, 'rgba(248,168,24,0.42)'); rg.addColorStop(0.5, 'rgba(248,168,24,0.1)'); rg.addColorStop(1, 'rgba(248,168,24,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  // soft mottling, like a painted studio wall
  const rnd = rng(5);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W, y = rnd() * H, r = 60 + rnd() * 220;
    const m = g.createRadialGradient(x, y, 0, x, y, r);
    m.addColorStop(0, rnd() > 0.5 ? 'rgba(20,110,100,0.07)' : 'rgba(0,10,12,0.10)'); m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

export function glowDot() {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,232,170,1)'); g.addColorStop(0.35, 'rgba(248,184,70,0.55)'); g.addColorStop(1, 'rgba(248,168,24,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return c;
}
