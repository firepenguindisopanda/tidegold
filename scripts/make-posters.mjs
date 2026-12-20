// Turns the Cycles hero render (scripts/blender/render-hero.py) into the web images in public/assets.
// Run with: npm run posters
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../model-inputs/renders/hero.png', import.meta.url));
const out = (name) => fileURLToPath(new URL(`../public/assets/${name}`, import.meta.url));

const jobs = [
  ['hero-render.webp', 2304, (s) => s.webp({ quality: 82 })], // the loading poster, sharp on large screens
  ['hero-render.jpg', 1536, (s) => s.jpeg({ quality: 84, mozjpeg: true })],
  ['hero-render-sm.webp', 768, (s) => s.webp({ quality: 80 })],
  ['hero-render-sm.jpg', 768, (s) => s.jpeg({ quality: 82, mozjpeg: true })],
];
for (const [name, width, encode] of jobs) {
  await encode(sharp(src).resize({ width })).toFile(out(name));
  console.log(`${name}: ${width} px, ${Math.round(statSync(out(name)).size / 1024)} KB`);
}
