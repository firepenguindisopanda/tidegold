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

/* ---------- Crumpled kraft paper normal map for the bag (wraps round the bag) ----------
   Laid out like the bag artwork: u walks the perimeter, v = 0 is the top of the bag. Crumpled paper is
   many flat facets meeting at sharp folds, so the height is built from cellular noise (distance to the
   second-nearest feature point minus the nearest), at two sizes, over soft dents and fine fibres.
   It is a normal map rather than a bump map: three.js shades bump maps from screen-space slopes, which
   breaks into visible blocks up close. */
const BAG_P = 4.705, BAG_H = 2.46; // perimeter and height (BAG in src/lib/dims.js)

function hash3(x, y, z, s) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return h ^ (h >>> 16);
}
// F2 - F1 cellular noise: 0 on the folds, rising toward the middle of each facet.
function cellFold(x, y, z, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let f1 = 9, f2 = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const h = hash3(ix + a, iy + b, iz + c, seed);
    const px = ix + a + ((h & 1023) / 1023), py = iy + b + (((h >>> 10) & 1023) / 1023), pz = iz + c + (((h >>> 20) & 1023) / 1023);
    const d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2;
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return Math.sqrt(f2) - Math.sqrt(f1);
}

async function bakeBagNormal() {
  const W = 3072, H = Math.round(W * (BAG_H / BAG_P)); // square texels
  const Rc = BAG_P / TAU;                                // noise runs on a cylinder: seamless round the bag
  const SEAL = 0.095;                                    // top share of the bag that is the sewn seam
  const h = new Float32Array(W * H);
  for (let j = 0; j < H; j++) {
    const v = j / H, y = v * BAG_H;
    for (let i = 0; i < W; i++) {
      const a = (i / W) * TAU, x = Math.cos(a) * Rc, z = Math.sin(a) * Rc;
      let e = 0.003 * fbm(x * 2.2, y * 2.2, z * 2.2, 3)            // soft dents (scene units)
        + 0.006 * Math.min(cellFold(x * 3.1, y * 3.1, z * 3.1, 1), 0.7) // big crumple facets
        + 0.0032 * Math.min(cellFold(x * 8.5 + 9, y * 8.5, z * 8.5, 2), 0.7) // small crinkles
        + 0.00018 * noise3(x * 160, y * 160, z * 160);            // paper fibres
      e *= smoothstep(SEAL - 0.01, SEAL + 0.02, v) * 0.5 + 0.5; // flatter where the paper is sewn together
      h[j * W + i] = e;
    }
  }
  const texel = BAG_P / W;
  const rgb = new Uint8Array(W * H * 3);
  for (let j = 0; j < H; j++) {
    const ju = Math.max(j - 1, 0), jd = Math.min(j + 1, H - 1);
    for (let i = 0; i < W; i++) {
      const il = (i - 1 + W) % W, ir = (i + 1) % W;
      const dx = (h[j * W + ir] - h[j * W + il]) / (2 * texel);
      const dy = (h[ju * W + i] - h[jd * W + i]) / ((jd - ju) * texel); // slope going up the bag
      const l = Math.hypot(dx, dy, 1);
      const o = (j * W + i) * 3;
      rgb[o] = (0.5 - 0.5 * dx / l) * 255;
      rgb[o + 1] = (0.5 - 0.5 * dy / l) * 255;
      rgb[o + 2] = (0.5 + 0.5 / l) * 255;
    }
  }
  await save('bag-normal.webp', rgb, W, H, 3, { quality: 88 });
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

// `npm run textures` bakes everything; `npm run textures -- bag stone` bakes only those.
const BAKES = { cutouts: bakeCutouts, stone: bakeStone, bag: bakeBagNormal, water: bakeWater, poster: bakePoster };
const only = process.argv.slice(2);
for (const [name, bake] of Object.entries(BAKES)) if (!only.length || only.includes(name)) await bake();
