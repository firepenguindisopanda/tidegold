import { C } from './palette.js';
import { rng } from './noise.js';

const TAU = Math.PI * 2;

/* ---------- Mock QR (deliberately not decodable) ---------- */
export function drawMockQR(ctx, x, y, size, seed = 7) {
  const n = 25, m = size / n;
  const rnd = rng(seed);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = C.deep;
  const inFinder = (i, j) => (i < 8 && j < 8) || (i > n - 9 && j < 8) || (i < 8 && j > n - 9);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (inFinder(i, j)) continue;
    if (rnd() > 0.52) ctx.fillRect(x + i * m, y + j * m, Math.ceil(m), Math.ceil(m));
  }
  const finder = (cx, cy) => {
    ctx.fillStyle = C.deep; ctx.fillRect(x + cx * m, y + cy * m, 7 * m, 7 * m);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + (cx + 1) * m, y + (cy + 1) * m, 5 * m, 5 * m);
    ctx.fillStyle = C.deep; ctx.fillRect(x + (cx + 2) * m, y + (cy + 2) * m, 3 * m, 3 * m);
  };
  finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
  ctx.fillStyle = '#fff'; ctx.fillRect(x + 10 * m, y + 10 * m, 5 * m, 5 * m);
  ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(x + 12.5 * m, y + 12.5 * m, 2 * m, 0, TAU); ctx.fill();
}
