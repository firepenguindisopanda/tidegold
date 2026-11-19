// Bakes the heavy procedural textures to image files in public/textures, so the browser downloads them
// instead of computing them at start-up (that used to freeze the page for over two seconds).
// Run with: npm run textures
//
// Text and labels are still drawn in the browser (src/lib/textures.js) because they need the web fonts.
import sharp from 'sharp';
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fbm, ridge, noise3, clamp, smoothstep, lerp } from '../src/lib/noise.js';

const OUT = fileURLToPath(new URL('../public/textures/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const TAU = Math.PI * 2;

async function save(name, data, w, h, channels, options) {
  await sharp(Buffer.from(data.buffer), { raw: { width: w, height: h, channels } }).webp(options).toFile(`${OUT}${name}`);
  console.log(`${name}: ${w} x ${h}, ${Math.round(statSync(`${OUT}${name}`).size / 1024)} KB`);
}

/* ---------- Tileable 2D noise (wraps every `period` cells) ---------- */
function hash2(x, y, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function pnoise(x, y, period, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const w = (v) => ((v % period) + period) % period;
  const a = hash2(w(xi), w(yi), seed), b = hash2(w(xi + 1), w(yi), seed);
  const c = hash2(w(xi), w(yi + 1), seed), d = hash2(w(xi + 1), w(yi + 1), seed);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy) * 2 - 1;
}
function pfbm(u, v, period, octaves, seed = 0) {
  let amp = 0.5, f = 1, sum = 0;
  for (let i = 0; i < octaves; i++) { sum += amp * pnoise(u * period * f, v * period * f, period * f, seed + i * 17); f *= 2; amp *= 0.5; }
  return sum;
}

/* ---------- Sandstone ----------
   Pale, pitted coastal limestone like the slab in TideGold.png. One height field drives both maps:
   - stone-normal.webp: tiles 3 x 3 across the slab's texture space (fine pits, layers and grain)
   - stone-color.webp:  covers the whole slab once (warm stains, darker pits and creases) */
const STONE_TILES = 3;
// Round holes scattered on a wrapping grid: 1 inside a hole, 0 outside.
function holes(u, v, period, seed, chance, rMin, rMax) {
  const x = u * period, y = v * period, xi = Math.floor(x), yi = Math.floor(y);
  const w = (n) => ((n % period) + period) % period;
  let best = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const cx = xi + dx, cy = yi + dy, hx = w(cx), hy = w(cy);
    if (hash2(hx, hy, seed) > chance) continue;
    const px = cx + 0.2 + 0.6 * hash2(hx, hy, seed + 1), py = cy + 0.2 + 0.6 * hash2(hx, hy, seed + 2);
    const r = lerp(rMin, rMax, hash2(hx, hy, seed + 3) ** 2);
    const squash = 0.6 + 0.8 * hash2(hx, hy, seed + 4); // holes are a little oval
    const d = Math.hypot((x - px) * squash, (y - py) / squash);
    best = Math.max(best, 1 - smoothstep(r * 0.55, r, d));
  }
  return best;
}

function stoneSurface(u0, v0) { // tile space, any real number (the field repeats every 1)
  // bend the coordinates a little so nothing lines up with the noise grid
  const u = u0 + 0.035 * pfbm(u0, v0, 5, 3, 91), v = v0 + 0.035 * pfbm(u0, v0, 5, 3, 97);
  const macro = pfbm(u, v, 4, 5, 3);
  const layers = Math.sin(v * TAU * 6 + macro * 5 + pnoise(u * 3, v * 3, 3, 9) * 1.5);     // bedding lines
  const crease = 1 - Math.abs(pnoise(u * 7 + macro, v * 7, 7, 21));                        // chipped edges
  const big = holes(u, v, 7, 40, 0.38, 0.1, 0.3);                                          // a few large pits
  const small = holes(u, v, 26, 55, 0.4, 0.1, 0.32);                                       // pinholes
  const grain = pnoise(u * 150, v * 150, 150, 70);
  const pit = clamp(big + small * 0.7, 0, 1);
  const height = 0.55 + 0.32 * macro + 0.05 * layers + 0.22 * (crease * crease - 0.5) - 0.45 * pit + 0.025 * grain;
  return { height, pit, macro, layers, crease: crease * crease, grain };
}

async function bakeStone() {
  // normal map from the height field, wrapping at the edges so it tiles
  const N = 1024, STRENGTH = 9;
  const hgt = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hgt[j * N + i] = stoneSurface(i / N, j / N).height;
  const nrm = new Uint8Array(N * N * 3);
  const at = (i, j) => hgt[((j + N) % N) * N + ((i + N) % N)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const dx = (at(i + 1, j) - at(i - 1, j)) * STRENGTH, dy = (at(i, j + 1) - at(i, j - 1)) * STRENGTH;
    const inv = 1 / Math.hypot(dx, dy, 1), o = (j * N + i) * 3;
    nrm[o] = (-dx * inv * 0.5 + 0.5) * 255; nrm[o + 1] = (dy * inv * 0.5 + 0.5) * 255; nrm[o + 2] = (inv * 0.5 + 0.5) * 255; // image rows run downwards
  }
  await save('stone-normal.webp', nrm, N, N, 3, { quality: 92 });

  for (const [name, S] of [['stone-color.webp', 2048], ['stone-color-sm.webp', 1024]]) {
    const rgb = new Uint8Array(S * S * 3);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const U = i / S, V = j / S;
      const s = stoneSurface(U * STONE_TILES, V * STONE_TILES);
      const stain = fbm(U * 2.2, V * 2.2, 8, 3);            // broad warm patches (not tiled)
      const bleach = fbm(U * 5 + 20, V * 5, 3, 3);
      let t = clamp(0.62 + s.macro * 0.5 + bleach * 0.35 + s.grain * 0.06, 0, 1);
      // ochre shadow tone -> pale sunlit sand, sampled from the photo
      let r = lerp(168, 236, t), g = lerp(116, 186, t), b = lerp(64, 128, t);
      const warm = smoothstep(0.05, 0.5, stain) * 0.3;       // rusty orange stains
      r = lerp(r, 222, warm); g = lerp(g, 150, warm); b = lerp(b, 78, warm);
      const dark = clamp(s.pit * 0.5 + smoothstep(0.8, 1, s.crease) * 0.14 + smoothstep(0.8, 1, -s.layers) * 0.07, 0, 0.7);
      r = lerp(r, 104, dark); g = lerp(g, 62, dark); b = lerp(b, 30, dark);
      const o = (j * S + i) * 3;
      rgb[o] = r; rgb[o + 1] = g; rgb[o + 2] = b;
    }
    await save(name, rgb, S, S, 3, { quality: 84 });
  }
}

/* ---------- Crumpled paper height map for the bag (periodic around the bag) ---------- */
async function bakeBagBump() {
  const W = 1024, H = 560, R = 1.6;
  const d = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    const v = j / H; // 0 = top of bag
    for (let i = 0; i < W; i++) {
      const u = i / W;
      const x = Math.cos(u * TAU) * R, z = Math.sin(u * TAU) * R, y = v * 5.5;
      let h = 0.5 + 0.34 * fbm(x * 1.3, y * 1.3, z * 1.3, 4)
        + 0.3 * (ridge(x * 2.1 + 7, y * 1.5, z * 2.1) - 0.55)
        + 0.16 * (ridge(x * 5.2, y * 4.3 + 3, z * 5.2) - 0.55)
        + 0.05 * noise3(x * 38, y * 38, z * 38);
      if (v < 0.1) h = h * 0.4 + 0.3 + 0.22 * Math.sin(v * H * 0.7); // crimped seal
      d[j * W + i] = clamp(h, 0, 1) * 255;
    }
  }
  await save('bag-bump.webp', d, W, H, 1, { quality: 90 });
}

/* ---------- Water ripples: tileable normal map built from summed sine waves ---------- */
async function bakeWater() {
  const S = 512;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const waves = Array.from({ length: 14 }, () => {
    const kx = Math.round((rnd() - 0.5) * 14), ky = Math.round((rnd() - 0.5) * 14) || 1;
    return { kx, ky, a: 0.9 / (1 + Math.hypot(kx, ky)), p: rnd() * TAU };
  });
  const d = new Uint8Array(S * S * 3);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i / S, v = j / S;
    let dx = 0, dy = 0;
    for (const w of waves) {
      const cs = Math.cos((w.kx * u + w.ky * v) * TAU + w.p) * w.a;
      dx += cs * w.kx; dy += cs * w.ky;
    }
    const nx = -dx * 0.22, ny = -dy * 0.22, inv = 1 / Math.hypot(nx, ny, 1), o = (j * S + i) * 3;
    d[o] = (nx * inv * 0.5 + 0.5) * 255; d[o + 1] = (ny * inv * 0.5 + 0.5) * 255; d[o + 2] = (inv * 0.5 + 0.5) * 255;
  }
  await save('water-normal.webp', d, S, S, 3, { quality: 92 });
}

/* ---------- Hero poster: smaller modern formats of the product photo ---------- */
async function bakePoster() {
  const src = fileURLToPath(new URL('../public/assets/tidegold-products.jpg', import.meta.url));
  const out = fileURLToPath(new URL('../public/assets/tidegold-products.webp', import.meta.url));
  await sharp(src).webp({ quality: 80 }).toFile(out);
  console.log(`tidegold-products.webp: ${Math.round(statSync(out).size / 1024)} KB (jpg is ${Math.round(statSync(src).size / 1024)} KB)`);
}

/* ---------- Section imagery: product and seaweed cut-outs from the photo ---------- */
async function bakeCutouts() {
  const inputs = fileURLToPath(new URL('../model-inputs/', import.meta.url));
  const assets = fileURLToPath(new URL('../public/assets/', import.meta.url));
  for (const [name, width] of [['products-cutout', 640], ['sprig-cutout', 520]]) {
    await sharp(`${inputs}${name}.png`).trim().resize({ width }).webp({ quality: 82 }).toFile(`${assets}${name}.webp`);
    const meta = await sharp(`${assets}${name}.webp`).metadata();
    console.log(`${name}.webp: ${meta.width} x ${meta.height}, ${Math.round(statSync(`${assets}${name}.webp`).size / 1024)} KB`);
  }
}

// The bag's front as it appears in TideGold.png, cut out and softened at the edges. The site paints it
// over the front of the 3D bag (see bagAtlas in src/lib/textures.js), so the print and paper match the photo.
async function bakeBagPhoto() {
  const inputs = fileURLToPath(new URL('../model-inputs/', import.meta.url));
  const out = fileURLToPath(new URL('../public/textures/bag-photo.webp', import.meta.url));
  const W = 1024;
  const { data, info } = await sharp(`${inputs}bag-cutout.png`).trim().resize({ width: W }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const alpha = Buffer.alloc(n);
  for (let i = 0; i < n; i++) alpha[i] = data[i * 4 + 3];
  // blur the mask, then keep only its upper half: the edge fades out inside the bag's outline
  const soft = await sharp(alpha, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(14).extractChannel(0).raw().toBuffer();
  for (let i = 0; i < n; i++) data[i * 4 + 3] = Math.max(0, Math.min(255, (soft[i] - 150) * 2.6));
  await sharp(data, { raw: info }).webp({ quality: 90, alphaQuality: 90 }).toFile(out);
  console.log(`bag-photo.webp: ${info.width} x ${info.height}, ${Math.round(statSync(out).size / 1024)} KB`);
}

// The bottle's label as it appears in TideGold.png, unrolled from the round bottle into a flat strip
// (the middle 150 degrees of the label). Only the printed gold parts are kept; the site paints the strip
// over the front of its own label (see bottleLabel in src/lib/textures.js).
const BOTTLE_PHOTO = { halfAngle: 75, solidAngle: 60, top: 0.2395, bottom: 0.6212, H: 664 }; // top/bottom: label window as a share of the bottle's height
async function bakeBottlePhoto() {
  const inputs = fileURLToPath(new URL('../model-inputs/', import.meta.url));
  const out = fileURLToPath(new URL('../public/textures/bottle-photo.webp', import.meta.url));
  const { data: src, info } = await sharp(`${inputs}bottle-cutout.png`).trim().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { halfAngle, solidAngle, top, bottom, H } = BOTTLE_PHOTO;
  const W = Math.round((2 * halfAngle / 360) * 2048);
  const rad = (d) => (d * Math.PI) / 180;
  const cx = (info.width - 1) / 2, R = info.width / 2 - 1.5;
  const px = Buffer.alloc(W * H * 4), gold = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    const sy = (top + (j / (H - 1)) * (bottom - top)) * (info.height - 1);
    const y0 = Math.floor(sy), fy = sy - y0, y1 = Math.min(y0 + 1, info.height - 1);
    for (let i = 0; i < W; i++) {
      const sx = cx + R * Math.sin(rad((i / (W - 1) - 0.5) * 2 * halfAngle));
      const x0 = Math.floor(sx), fx = sx - x0, x1 = Math.min(x0 + 1, info.width - 1);
      const o = (j * W + i) * 4;
      for (let k = 0; k < 3; k++) {
        const a = src[(y0 * info.width + x0) * 4 + k] * (1 - fx) + src[(y0 * info.width + x1) * 4 + k] * fx;
        const b = src[(y1 * info.width + x0) * 4 + k] * (1 - fx) + src[(y1 * info.width + x1) * 4 + k] * fx;
        px[o + k] = a * (1 - fy) + b * fy;
      }
      gold[j * W + i] = px[o] > px[o + 2] + 50 ? 1 : 0;
    }
  }
  // In each column the label runs from its first gold pixel down to its last (the foil line under the wave).
  // `edge` is where the gold band itself ends, just above the dark gap before that line.
  const first = new Float32Array(W), last = new Float32Array(W), edge = new Float32Array(W);
  for (let i = 0; i < W; i++) {
    const g = (j) => gold[j * W + i];
    let a = 0; while (a < H && !g(a)) a++;
    let z = H - 1; while (z > a && !g(z)) z--;
    let e = z; while (e > a && g(e)) e--;   // up through the foil line
    while (e > a && !g(e)) e--;             // up through the dark gap
    first[i] = a; last[i] = z; edge[i] = e;
  }
  const median = (arr, i, r = 6) => [...arr.slice(Math.max(0, i - r), i + r + 1)].sort((x, y) => x - y)[Math.min(r, i)] ;
  const topRow = Math.round([...first].sort((x, y) => x - y)[W >> 1]) + 1;
  const mask = Buffer.alloc(W * H);
  for (let i = 0; i < W; i++) {
    const z = median(last, i);
    for (let j = topRow; j <= z; j++) mask[j * W + i] = 255;
  }
  const at = (deg) => Math.round((0.5 + deg / (2 * halfAngle)) * (W - 1));
  const share = (v) => (v / H).toFixed(4);
  console.log(`bottle-photo.webp: PHOTO_LABEL = { top: ${share(topRow)}, edgeLeft: ${share(median(edge, at(-solidAngle + 2)))}, edgeRight: ${share(median(edge, at(solidAngle - 2)))} }`);
  const soft = await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const deg = Math.abs((i / (W - 1) - 0.5) * 2 * halfAngle);
    const fade = Math.min(1, Math.max(0, (halfAngle - deg) / (halfAngle - solidAngle)));
    px[(j * W + i) * 4 + 3] = soft[j * W + i] * fade;
  }
  await sharp(px, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 95 }).toFile(out);
  console.log(`bottle-photo.webp: ${W} x ${H}, ${Math.round(statSync(out).size / 1024)} KB`);
}

await bakeCutouts();
await bakeBagPhoto();
await bakeBottlePhoto();
await bakeStone();
await bakeBagBump();
await bakeWater();
await bakePoster();
