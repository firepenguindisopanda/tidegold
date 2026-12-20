// Lazily built, shared geometry and textures (used by both the hero scene and the product viewer).
import * as THREE from 'three';
import * as tex from '../lib/textures.js';
import * as geo from './geometry.js';
import { lowPower } from '../lib/dims.js';

const cache = new Map();
const once = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
const s = lowPower ? 0.5 : 1.25; // bag artwork: 5120 px round the bag on desktop, so the front print is about 2000 px wide

export const assets = {
  get bottleBody() { return once('bottleBody', geo.bottleBodyGeometry); },
  get bottleCap() { return once('bottleCap', geo.bottleCapGeometry); },
  get bag() { return once('bag', () => geo.bagGeometry(lowPower ? 0.7 : 1)); },
  get slab() { return once('slab', () => geo.slabGeometry(6.6, 1.0, 3.6, lowPower ? 0.7 : 1)); },
  sprig(seed) { return once(`sprig${seed}`, () => geo.sprigGeometries(seed)); },

  get label() { return once('label', () => tex.canvasTexture(tex.bottleLabel(), { anisotropy: 16, repeat: [1, 1], wrapAround: true })); },
  get labelFoil() { return once('labelFoil', () => tex.canvasTexture(tex.bottleLabelFoil(), { srgb: false })); },
  get bagAtlas() { return once('bagAtlas', () => tex.canvasTexture(tex.bagAtlas(s), { anisotropy: 16, repeat: [1, 1], wrapAround: true })); },
  get backdrop() { return once('backdrop', () => tex.canvasTexture(tex.backdrop())); },
  get dot() { return once('dot', () => tex.canvasTexture(tex.glowDot())); },
};

// Textures baked to image files by scripts/bake-textures.mjs (they used to be computed here at start-up,
// which froze the page). They start downloading as soon as this module loads.
const BAKED = {
  bagNormal: ['bag-normal.webp', { wrapS: true }],
  waterNormal: ['water-normal.webp', { repeat: [10, 10] }],
};
// Only for the code-built slab, so only downloaded if the scanned rock fails to load.
const BAKED_STONE = {
  stoneColor: [lowPower ? 'stone-color-sm.webp' : 'stone-color.webp', { srgb: true }],
  stoneNormal: ['stone-normal.webp', { repeat: [3, 3] }],
};
const loadBaked = (files, into) => Promise.all(Object.entries(files).map(async ([key, [file, o]]) => {
  const t = await new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}textures/${file}`);
  t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  if (o.wrapS || o.repeat) t.wrapS = THREE.RepeatWrapping;
  if (o.repeat) { t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
  into[key] = t;
}));

// Returns a hook to call inside a 3D component: it waits (React Suspense) until the textures have arrived.
function suspending(files) {
  const out = {};
  let state = 'pending', error = null, loading = null;
  const start = () => { loading ??= loadBaked(files, out).then(() => { state = 'ready'; }, (e) => { state = 'failed'; error = e; }); };
  const read = () => {
    start();
    if (state === 'pending') throw loading;
    if (state === 'failed') throw error;
    return out;
  };
  return { start, read };
}
const main = suspending(BAKED);
main.start();
export const useBakedTextures = main.read;
export const useStoneTextures = suspending(BAKED_STONE).read;
