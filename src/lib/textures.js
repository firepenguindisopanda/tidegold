// Procedural textures drawn on canvas: the bottle label, the bag artwork and the backdrop.
// Each function returns a canvas; canvasTexture() wraps it for Three.js.
import * as THREE from 'three';
import { C } from './palette.js';
import { BAG, lowPower } from './dims.js';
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
  for (let x = x0; x < x1; x += step) ctx.lineTo(x, y0(x));
  ctx.lineTo(x1, y0(x1)); // end exactly on x1, so bands drawn side by side leave no gap
  for (let x = x1; x > x0; x -= step) ctx.lineTo(x, y1(x));
  ctx.lineTo(x0, y1(x0));
  ctx.closePath();
  ctx.fill();
}

/* ---------- Bottle label: gold band with a wave edge, foil swoosh, QR on the back ---------- */
const LABEL_W = 2048, LABEL_H = 664;
const labelEdge = (x) => LABEL_H * 0.75 - LABEL_H * 0.05 * Math.sin((x / LABEL_W - 0.5) * TAU * 2 + 0.9);
const labelLine = (x) => labelEdge(x) + LABEL_H * (0.075 + 0.03 * Math.sin((x / LABEL_W - 0.5) * TAU * 2 - 0.4));
const labelLineW = (x) => LABEL_H * (0.016 + 0.012 * Math.cos((x / LABEL_W - 0.5) * TAU * 2 + 0.3));

// Drawn at LABEL_SCALE times its layout size so the print stays sharp in close-ups.
const LABEL_SCALE = lowPower ? 1 : 2;

export function bottleLabel() {
  const [c, ctx] = makeCanvas(LABEL_W * LABEL_SCALE, LABEL_H * LABEL_SCALE);
  ctx.scale(LABEL_SCALE, LABEL_SCALE);
  const W = LABEL_W, H = LABEL_H;
  // gold band
  const lg = ctx.createLinearGradient(0, 0, 0, H * 0.8);
  lg.addColorStop(0, '#f8c549'); lg.addColorStop(0.5, '#efa926'); lg.addColorStop(1, '#dc9015');
  ctx.fillStyle = lg;
  const edge = labelEdge;
  band(ctx, W, () => 0, edge);
  // lighter highlight just inside the wave edge
  ctx.fillStyle = 'rgba(255, 226, 150, 0.85)';
  band(ctx, W, (x) => edge(x) - H * 0.03, edge);
  // foil swoosh line on the teal below
  ctx.fillStyle = goldGradient(ctx, 0, W / 2);
  band(ctx, W / 2, (x) => labelLine(x) - labelLineW(x), (x) => labelLine(x) + labelLineW(x), 0, W / 2);
  ctx.fillStyle = goldGradient(ctx, W / 2, W);
  band(ctx, W, (x) => labelLine(x) - labelLineW(x), (x) => labelLine(x) + labelLineW(x), W / 2, W);

  // front
  ctx.fillStyle = '#06403d'; ctx.textBaseline = 'alphabetic';
  // sizes as in the product photo: the name nearly fills the front, LIQUID spaced out below it
  ctx.font = `800 150px ${FONT}`;
  spaced(ctx, 'TIDEGOLD', W / 2, H * 0.42, 0, 660);
  ctx.font = `700 64px ${FONT}`;
  spaced(ctx, 'LIQUID', W / 2, H * 0.575, 16, 290);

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
  return c;
}

// G = roughness, B = metalness. Foil parts are metal, the rest is satin print.
export function bottleLabelFoil() {
  const [c, ctx] = makeCanvas(LABEL_W, LABEL_H);
  ctx.fillStyle = 'rgb(0, 118, 0)';
  ctx.fillRect(0, 0, LABEL_W, LABEL_H);
  ctx.fillStyle = 'rgb(0, 80, 120)';
  band(ctx, LABEL_W, (x) => labelEdge(x) - LABEL_H * 0.03, labelEdge);
  band(ctx, LABEL_W, (x) => labelLine(x) - labelLineW(x), (x) => labelLine(x) + labelLineW(x));
  return c;
}

/* ---------- Soil bag: one atlas wrapped around the whole bag ---------- */
// u = 0.5 is the centre of the front, u = 0 (and 1) the centre of the back, u = 0.75 the side where the
// teal stands tall. The wave is one design: it rises across the front, carries on round that side and
// falls across the back. The low side (u = 0.25) stays plain kraft.

// Traced from the reference pictures in model-inputs/user/soil-reference (front.webp, back.webp), as
// [scene units round the bag from the centre of the front, share of the bag's height from the top].
// The pictures are a touch wider than the flat part of the model, so they are drawn in slightly, and a
// little more toward the low side, where the teal has to stop before the gusset starts.
const fit = (x, low) => (x - 543) * (low ? 0.9 : 0.96);
const onFront = (...p) => p.map(([x, y]) => [(fit(x, x < 543) / 1335) * BAG.H, (y - 57) / 1335]);
const onBack = (...p) => p.map(([x, y]) => [BAG.P / 2 + (fit(x, x > 543) / 1373) * BAG.H, (y - 37) / 1373]);
const WAVE = {
  goldTop: [
    ...onFront([97, 1117], [130, 1096], [165, 1087], [200, 1081], [235, 1079], [270, 1077], [305, 1074], [340, 1068], [375, 1062], [410, 1052], [445, 1040], [480, 1024], [515, 1005], [550, 983], [585, 962], [620, 938], [655, 912], [690, 887], [725, 866], [760, 850], [795, 838], [830, 830], [865, 825], [900, 823], [935, 824]),
    ...onBack([130, 837], [165, 838], [200, 842], [235, 849], [270, 861], [305, 877], [340, 896], [375, 918], [410, 943], [445, 969], [480, 992], [515, 1015], [550, 1035], [585, 1051], [620, 1065], [655, 1075], [690, 1085], [725, 1092], [760, 1097], [795, 1100], [830, 1102], [865, 1103], [900, 1106], [935, 1114], [970, 1128], [990, 1139], [1000, 1149], [1010, 1164], [1020, 1188], [1027, 1215]),
  ],
  goldBottom: [
    ...onFront([97, 1117], [130, 1102], [165, 1095], [200, 1092], [235, 1091], [270, 1092], [305, 1092], [340, 1091], [375, 1088], [410, 1082], [445, 1074], [480, 1062], [515, 1048], [550, 1030], [585, 1009], [620, 986], [655, 964], [690, 942], [725, 924], [760, 909], [795, 897], [830, 888], [865, 882], [900, 879], [935, 880]),
    ...onBack([130, 885], [165, 886], [200, 890], [235, 898], [270, 909], [305, 923], [340, 940], [375, 961], [410, 984], [445, 1007], [480, 1029], [515, 1049], [550, 1065], [585, 1078], [620, 1089], [655, 1098], [690, 1104], [725, 1108], [760, 1110], [795, 1110], [830, 1109], [865, 1109], [900, 1111], [935, 1117], [970, 1129], [985, 1137]),
  ],
  // the thin second swoosh, front and back; on the back it runs into the end of the main band
  frontLineTop: onFront([97, 1117], [130, 1109], [165, 1105], [200, 1107], [235, 1110], [270, 1115], [305, 1118], [340, 1119], [375, 1119], [410, 1117], [445, 1112], [480, 1105], [515, 1096], [550, 1085], [585, 1070], [620, 1053], [666, 1026]),
  frontLineBottom: onFront([97, 1140], [130, 1130], [165, 1128], [200, 1131], [235, 1136], [270, 1140], [305, 1143], [340, 1144], [375, 1142], [410, 1137], [445, 1130], [480, 1121], [515, 1109], [550, 1095], [585, 1078], [620, 1057], [666, 1026]),
  backLineTop: onBack([350, 1003], [410, 1042], [445, 1060], [480, 1077], [515, 1092], [550, 1104], [585, 1113], [620, 1121], [655, 1125], [690, 1128], [725, 1129], [760, 1128], [795, 1124], [830, 1121], [865, 1120], [900, 1120], [935, 1122], [970, 1129], [985, 1137]),
  backLineBottom: onBack([350, 1003], [410, 1047], [445, 1068], [480, 1087], [515, 1104], [550, 1119], [585, 1130], [620, 1139], [655, 1145], [690, 1149], [725, 1151], [760, 1151], [795, 1149], [830, 1146], [865, 1144], [900, 1142], [935, 1143], [970, 1148], [990, 1158], [1000, 1166], [1010, 1177], [1020, 1196], [1027, 1215]),
};
// Smooth curve through the points (cubic Hermite with averaged slopes)
function curve(pts) {
  const slope = (i) => {
    const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  return (x) => {
    let i = 0;
    while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, t = clamp((x - x0) / h, 0, 1);
    const t2 = t * t, t3 = t2 * t;
    return y0 * (2 * t3 - 3 * t2 + 1) + y1 * (3 * t2 - 2 * t3) + h * (slope(i) * (t3 - 2 * t2 + t) + slope(i + 1) * (t3 - t2));
  };
}

export function bagAtlas(scale = 1) {
  const W0 = 4096 * scale;
  const [c, ctx, W, H] = makeCanvas(W0, W0 * (BAG.H / BAG.P));
  const ppu = W / BAG.P; // pixels per scene unit
  const k = W / 4096;
  const rnd = rng(42);

  // kraft paper: soft mottling, fibres, a few dark flecks
  ctx.fillStyle = '#b08a60'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * W, y = rnd() * H, r = (160 + rnd() * 420) * k;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(222, 172, 112, 0.10)' : 'rgba(140, 92, 46, 0.08)');
    g.addColorStop(1, 'rgba(180, 130, 78, 0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const fibres = Math.round(52000 * scale * scale);
  for (let i = 0; i < fibres; i++) {
    const a = 0.03 + rnd() * 0.1;
    ctx.fillStyle = rnd() > 0.5 ? `rgba(104, 62, 24, ${a})` : `rgba(255, 232, 196, ${a})`;
    const len = (2 + rnd() * 16) * k, flat = rnd() > 0.4;
    ctx.fillRect(rnd() * W, rnd() * H, flat ? len : 1.5 * k, flat ? 1.5 * k : len * 0.6);
  }
  for (let i = 0; i < 1400 * scale * scale; i++) {
    ctx.fillStyle = `rgba(74, 42, 14, ${0.15 + rnd() * 0.3})`;
    ctx.fillRect(rnd() * W, rnd() * H, (1 + rnd() * 3) * k, (1 + rnd() * 2) * k);
  }

  // the printed wave, in one piece. It runs past u = 1 (the back's centre), so it is drawn twice.
  const wave = Object.fromEntries(Object.entries(WAVE).map(([name, pts]) => [name, curve(pts)]));
  const from = WAVE.goldTop[0][0], to = WAVE.goldTop.at(-1)[0];
  const merge = WAVE.goldBottom.at(-1)[0]; // where the two gold lines meet on the back
  [W / 2, -W / 2].forEach((x0) => { // x0 = where the centre of the front falls
    const X = (u) => x0 + u * ppu;
    const at = (f) => (x) => f((x - x0) / ppu) * H;
    const strip = (top, bottom, a, b) => band(ctx, W, at(top), at(bottom), X(a), X(b), 3);
    ctx.fillStyle = '#06463f';
    band(ctx, W, (x) => at(wave.goldTop)(x) + 2 * k, () => H, X(from), X(to), 3);
    // print sits on paper: let a little grain show through
    for (let i = 0; i < fibres * 0.3; i++) {
      const u = from + rnd() * (to - from), x = X(u), y = H * 0.58 + rnd() * H * 0.42;
      if (y < at(wave.goldTop)(x) + 4 * k) continue;
      ctx.fillStyle = rnd() > 0.5 ? `rgba(150, 205, 195, ${0.02 + rnd() * 0.05})` : `rgba(0, 18, 16, ${0.04 + rnd() * 0.08})`;
      ctx.fillRect(x, y, Math.min((2 + rnd() * 9) * k, X(to) - x), 1.5 * k);
    }
    const gold = ctx.createLinearGradient(X(from), 0, X(to), 0);
    [[0, '#cf9526'], [0.2, '#d09a2e'], [0.3, '#e2b555'], [0.4, '#cb8f1f'], [0.55, '#c98c1c'], [0.7, '#e2b555'], [0.8, '#cf9728'], [0.93, '#dcab45'], [1, '#c98c1c']].forEach(([o, col]) => gold.addColorStop(o, col));
    ctx.fillStyle = gold;
    strip(wave.goldTop, wave.goldBottom, from, merge);
    strip(wave.goldTop, wave.backLineBottom, merge, to);
    strip(wave.frontLineTop, wave.frontLineBottom, from, WAVE.frontLineTop.at(-1)[0]);
    strip(wave.backLineTop, wave.backLineBottom, WAVE.backLineTop[0][0], merge);
  });

  // front lettering, placed as in the reference
  ctx.fillStyle = '#063f39'; ctx.textBaseline = 'alphabetic';
  ctx.font = `800 ${220 * k}px ${FONT}`;
  spaced(ctx, 'TIDEGOLD', W / 2, H * 0.44, 0, 1.305 * ppu);
  ctx.font = `700 ${100 * k}px ${FONT}`;
  spaced(ctx, 'SOIL', W / 2, H * 0.5176, 44 * k, 0.49 * ppu);

  // glued centre seam down the back
  [0, W].forEach((cx) => {
    const half = 0.017 * ppu;
    ctx.fillStyle = 'rgba(70, 40, 12, 0.07)'; ctx.fillRect(cx - half, 0, half * 2, H);
    [-half, half].forEach((dx) => {
      ctx.fillStyle = 'rgba(60, 34, 10, 0.4)'; ctx.fillRect(cx + dx - k, 0, 2.4 * k, H);
      ctx.fillStyle = 'rgba(255, 226, 180, 0.22)'; ctx.fillRect(cx + dx + 1.4 * k, 0, 2 * k, H);
    });
  });

  // sewn top seam: slightly darker doubled paper, two rows of pale stitching
  ctx.fillStyle = 'rgba(96, 56, 20, 0.10)'; ctx.fillRect(0, 0, W, H * 0.092);
  [0.036, 0.084].forEach((v) => {
    for (let x = 0; x < W; x += 19 * k) {
      ctx.fillStyle = 'rgba(70, 38, 12, 0.45)'; ctx.fillRect(x, H * v + 2.5 * k, 14 * k, 3 * k);
      ctx.fillStyle = 'rgba(246, 230, 206, 0.95)'; ctx.fillRect(x, H * v, 14 * k, 3.2 * k);
    }
  });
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
