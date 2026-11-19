// Turns the raw AI-generated models in model-inputs/generated into small web-ready files in public/models.
// Run with: npm run models
//
// Bottle: keeps the shape, cuts off the floor plate the generator adds, sizes it so the site's own label
//        fits around it, and colours the cap a shade darker than the body.
// Bag:   keeps the shape only. The generated print is garbled, so the texture is dropped and the
//        site paints its own clean artwork on at load time (see bagArtworkUVs in src/three/models.js).
// Sprig: keeps shape and colour, cuts away the patch of stone shadow that came with it, and lays it flat.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { statSync } from 'node:fs';

const root = fileURLToPath(new URL('..', import.meta.url));
const SRC = `${root}model-inputs/generated/`;
const OUT = `${root}public/models/`;

// Width and height must match BAG in src/lib/dims.js. Depth is the generated bag squeezed a little thinner.
const BAG = { W: 1.8, H: 2.46, D: 0.8 };
const PLATE_TOL = 0.015; // how far from the stone patch's plane a flat triangle still counts as patch (sprig is about 1 long)

await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// The single mesh primitive, with its node transform baked into the vertex positions.
function soleMesh(doc) {
  const node = doc.getRoot().listNodes().find((n) => n.getMesh());
  const prim = node.getMesh().listPrimitives()[0];
  const m = node.getWorldMatrix();
  const pos = prim.getAttribute('POSITION').getArray();
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    out[i] = m[0] * x + m[4] * y + m[8] * z + m[12];
    out[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
    out[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  }
  for (const n of doc.getRoot().listNodes()) n.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return { prim, pos: out };
}

function bounds(pos) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < min[k]) min[k] = pos[i]; if (pos[i] > max[k]) max[k] = pos[i]; }
  return { min, max, size: max.map((v, k) => v - min[k]), mid: max.map((v, k) => (v + min[k]) / 2) };
}

function dropNormals(prim) {
  const normal = prim.getAttribute('NORMAL');
  if (normal) { prim.setAttribute('NORMAL', null); normal.dispose(); } // recomputed in the browser
}

// Hunyuan3D stands every object on a thin floor plate. Find where the plate ends (the outline suddenly
// shrinks to the object's own) and drop every triangle below that height.
function cutFloorPlate(prim, pos) {
  const b = bounds(pos), BINS = 400;
  const lo = Array.from({ length: BINS }, () => [Infinity, Infinity]), hi = Array.from({ length: BINS }, () => [-Infinity, -Infinity]);
  const bin = (y) => Math.min(BINS - 1, Math.floor(((y - b.min[1]) / b.size[1]) * BINS));
  for (let i = 0; i < pos.length; i += 3) {
    const k = bin(pos[i + 1]);
    lo[k][0] = Math.min(lo[k][0], pos[i]); hi[k][0] = Math.max(hi[k][0], pos[i]);
    lo[k][1] = Math.min(lo[k][1], pos[i + 2]); hi[k][1] = Math.max(hi[k][1], pos[i + 2]);
  }
  const area = lo.map((l, k) => Math.max(0, hi[k][0] - l[0]) * Math.max(0, hi[k][1] - l[1]));
  const body = [...area.slice(BINS * 0.1, BINS * 0.5)].sort((p, q) => p - q)[Math.floor(BINS * 0.2)]; // typical outline of the object
  let top = -1;
  for (let k = 0; k < BINS * 0.1; k++) if (area[k] > body * 1.25) top = k;
  if (top < 0) return 0;
  const cutY = b.min[1] + ((top + 1.5) / BINS) * b.size[1];
  const idx = prim.getIndices().getArray(), kept = [];
  for (let t = 0; t < idx.length; t += 3) {
    if ((pos[idx[t] * 3 + 1] + pos[idx[t + 1] * 3 + 1] + pos[idx[t + 2] * 3 + 1]) / 3 >= cutY) kept.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  prim.getIndices().setArray(new Uint32Array(kept));
  return cutY;
}

// Bounds of only the vertices that are still used by a triangle.
function usedBounds(prim, pos) {
  const used = new Set(prim.getIndices().getArray());
  const sub = new Float32Array(used.size * 3); let n = 0;
  for (const i of used) { sub[n++] = pos[i * 3]; sub[n++] = pos[i * 3 + 1]; sub[n++] = pos[i * 3 + 2]; }
  return bounds(sub);
}

const srgbToLinear = (hex) => [1, 3, 5].map((o) => { const c = parseInt(hex.slice(o, o + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

const report = (name, doc) => {
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const kb = Math.round(statSync(`${OUT}${name}`).size / 1024);
  console.log(`${name}: ${prim.getIndices().getCount() / 3} triangles, ${kb} KB`);
};

/* ---------- Bottle ---------- */
{
  const doc = await io.read(`${SRC}bottle-shape-hunyuan.glb`);
  const { prim, pos } = soleMesh(doc);
  cutFloorPlate(prim, pos);
  const b = usedBounds(prim, pos);
  const H = b.size[1];
  // radius of the bottle at each height, measured around its own axis
  const mids = [];
  for (let i = 0; i < pos.length; i += 3) { const t = (pos[i + 1] - b.min[1]) / H; if (t > 0.3 && t < 0.6) mids.push([pos[i], pos[i + 2]]); }
  const cx = mids.reduce((p, q) => p + q[0], 0) / mids.length, cz = mids.reduce((p, q) => p + q[1], 0) / mids.length;
  const BINS = 240, rs = Array.from({ length: BINS }, () => []);
  for (let i = 0; i < pos.length; i += 3) {
    const t = (pos[i + 1] - b.min[1]) / H;
    if (t >= 0 && t < 1) rs[Math.floor(t * BINS)].push(Math.hypot(pos[i] - cx, pos[i + 2] - cz));
  }
  // outer radius per slice (90th percentile, so inner or stray vertices do not count)
  const prof = rs.map((r) => (r.length ? r.sort((p, q) => p - q)[Math.floor(r.length * 0.9)] : 0));
  const R = [...prof.slice(BINS * 0.3, BINS * 0.6)].sort((p, q) => p - q)[Math.floor(BINS * 0.15)];
  const s = 0.5 / R; // the site's label is made for a body of radius 0.5
  let shoulder = Math.floor(BINS * 0.5); while (shoulder < BINS - 1 && prof[shoulder] > R * 0.985) shoulder++;
  let neck = shoulder; for (let k = shoulder; k < BINS * 0.97; k++) if (prof[k] < prof[neck]) neck = k;
  const capR = [...prof.slice(Math.floor(BINS * 0.93), Math.floor(BINS * 0.98))].sort((p, q) => p - q)[2];
  let cap = neck; while (cap < BINS - 1 && prof[cap] < capR * 0.97) cap++;
  const band = prof.slice(Math.floor(BINS * 0.38), shoulder - 2);
  console.log(`bottle: height ${(H * s).toFixed(3)}, shoulder starts ${((shoulder / BINS) * H * s).toFixed(3)}, cap from ${((cap / BINS) * H * s).toFixed(3)}, `
    + `cap radius ${(capR * s).toFixed(3)}, label zone radius ${(Math.min(...band) * s).toFixed(4)} to ${(Math.max(...band) * s).toFixed(4)}`);
  const capY = (cap / BINS) * H * s;
  const color = new Float32Array(pos.length);
  const bodyC = srgbToLinear('#075049'), capC = srgbToLinear('#06433d');
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (pos[i] - cx) * s; pos[i + 1] = (pos[i + 1] - b.min[1]) * s; pos[i + 2] = (pos[i + 2] - cz) * s;
    color.set(pos[i + 1] >= capY ? capC : bodyC, i);
  }
  prim.getAttribute('POSITION').setArray(pos);
  dropNormals(prim);
  prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(color).setBuffer(doc.getRoot().listBuffers()[0]));
  prim.setMaterial(null);
  await doc.transform(
    prune(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.06, error: 0.0004 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  await io.write(`${OUT}bottle.glb`, doc);
  report('bottle.glb', doc);
}

/* ---------- Bag ---------- */
// Two generated bags are kept in model-inputs/generated. Change BAG_SOURCE to switch:
//   'hunyuan': smooth, full bag with soft folds, close to the photo (default)
//   'trellis': heavily crumpled paper
const BAG_SOURCE = 'hunyuan';
{
  const doc = await io.read(`${SRC}${BAG_SOURCE === 'hunyuan' ? 'bag-shape-hunyuan-v2.glb' : 'bag-trellis.glb'}`);
  const { prim, pos } = soleMesh(doc);
  if (BAG_SOURCE === 'hunyuan') {
    // already faces +Z: cut the floor plate, stand it on y = 0, fit it to the site's size
    cutFloorPlate(prim, pos);
    const b = usedBounds(prim, pos);
    const sx = BAG.W / b.size[0], sy = BAG.H / b.size[1], sz = BAG.D / b.size[2];
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = (pos[i] - b.mid[0]) * sx; pos[i + 1] = (pos[i + 1] - b.min[1]) * sy; pos[i + 2] = (pos[i + 2] - b.mid[2]) * sz;
    }
  } else {
    const b = bounds(pos);
    // this generator put the bag's front on +X; turn it to face +Z, stand it on y = 0, fit it to the site's size
    const sx = BAG.W / b.size[2], sy = BAG.H / b.size[1], sz = BAG.D / b.size[0];
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i] - b.mid[0], y = pos[i + 1] - b.min[1], z = pos[i + 2] - b.mid[2];
      pos[i] = -z * sx; pos[i + 1] = y * sy; pos[i + 2] = x * sz;
    }
  }
  prim.getAttribute('POSITION').setArray(pos);
  dropNormals(prim);
  const uv = prim.getAttribute('TEXCOORD_0');
  prim.setAttribute('TEXCOORD_0', null); uv?.dispose();
  prim.setMaterial(null);
  await doc.transform(
    prune(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: BAG_SOURCE === 'hunyuan' ? 0.07 : 0.4, error: 0.0005 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  await io.write(`${OUT}bag.glb`, doc);
  report('bag.glb', doc);
}

/* ---------- Sprig ---------- */
{
  const doc = await io.read(`${SRC}sprig-trellis.glb`);
  const { prim, pos } = soleMesh(doc);
  const idx = prim.getIndices().getArray();
  const uv = prim.getAttribute('TEXCOORD_0').getArray();
  const mat = prim.getMaterial();
  const { data, info } = await sharp(Buffer.from(mat.getBaseColorTexture().getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });

  // keep only seaweed-coloured triangles: saturated orange, not the pale stone patch underneath
  const seaweed = (t) => {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const u = (uv[a * 2] + uv[b * 2] + uv[c * 2]) / 3, v = (uv[a * 2 + 1] + uv[b * 2 + 1] + uv[c * 2 + 1]) / 3;
    const px = Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width)));
    const py = Math.min(info.height - 1, Math.max(0, Math.floor(v * info.height)));
    const o = (py * info.width + px) * 3, R = data[o], G = data[o + 1], B = data[o + 2];
    return R > 60 && B < R * 0.42 && G < R * 0.8;
  };
  let kept = []; const cut = [0, 0, 0]; let nCut = 0;
  for (let t = 0; t < idx.length / 3; t++) {
    if (seaweed(t)) kept.push(idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]);
    else { nCut++; for (let k = 0; k < 3; k++) cut[k] += pos[idx[t * 3] * 3 + k]; }
  }
  console.log(`sprig: cut ${nCut} of ${idx.length / 3} triangles as stone`);

  // The stone patch under the sprig is the same colour as the seaweed, so find it by shape: it is the
  // biggest flat sheet in the model. Try many triangles' planes and keep the one most flat area lies on.
  const nTri0 = kept.length / 3;
  const face = new Float32Array(nTri0 * 7); // centre xyz, unit normal xyz, area
  for (let t = 0; t < nTri0; t++) {
    const [a, b, c] = [kept[t * 3] * 3, kept[t * 3 + 1] * 3, kept[t * 3 + 2] * 3];
    const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
    const e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const len = Math.hypot(...n) || 1e-12;
    face.set([(pos[a] + pos[b] + pos[c]) / 3, (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3, n[0] / len, n[1] / len, n[2] / len, len / 2], t * 7);
  }
  const onPlane = (t, P) => {
    const o = t * 7;
    const d = (face[o] - P[0]) * P[3] + (face[o + 1] - P[1]) * P[4] + (face[o + 2] - P[2]) * P[5];
    return Math.abs(d) < PLATE_TOL && Math.abs(face[o + 3] * P[3] + face[o + 4] * P[4] + face[o + 5] * P[5]) > 0.8;
  };
  let seed = 12345, best = null, bestArea = 0;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let trial = 0; trial < 400; trial++) {
    const P = face.slice(Math.floor(rand() * nTri0) * 7).slice(0, 6);
    let area = 0;
    for (let t = 0; t < nTri0; t++) if (onPlane(t, P)) area += face[t * 7 + 6];
    if (area > bestArea) { bestArea = area; best = P; }
  }
  const off = [];
  for (let t = 0; t < nTri0; t++) if (!onPlane(t, best)) off.push(kept[t * 3], kept[t * 3 + 1], kept[t * 3 + 2]);
  console.log(`sprig: cut ${nTri0 - off.length / 3} more triangles as the flat patch underneath`);
  kept = off;

  // Lay it flat on that sheet's plane, with its longest direction along X.
  const used = [...new Set(kept)];
  const mean = [0, 0, 0];
  for (const i of used) for (let k = 0; k < 3; k++) mean[k] += pos[i * 3 + k] / used.length;
  const up = [best[3], best[4], best[5]];
  if ((mean[0] - best[0]) * up[0] + (mean[1] - best[1]) * up[1] + (mean[2] - best[2]) * up[2] < 0) for (let k = 0; k < 3; k++) up[k] = -up[k];
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const i of used) {
    const p = [pos[i * 3] - mean[0], pos[i * 3 + 1] - mean[1], pos[i * 3 + 2] - mean[2]];
    const h = p[0] * up[0] + p[1] * up[1] + p[2] * up[2];
    for (let k = 0; k < 3; k++) p[k] -= h * up[k]; // spread within the ground plane only
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) C[r][c] += p[r] * p[c];
  }
  const ax = eigenvectors(C)[0];
  const az = [ax[1] * up[2] - ax[2] * up[1], ax[2] * up[0] - ax[0] * up[2], ax[0] * up[1] - ax[1] * up[0]];
  const flat = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const p = [pos[i] - mean[0], pos[i + 1] - mean[1], pos[i + 2] - mean[2]];
    flat[i] = p[0] * ax[0] + p[1] * ax[1] + p[2] * ax[2];
    flat[i + 1] = p[0] * up[0] + p[1] * up[1] + p[2] * up[2];
    flat[i + 2] = p[0] * az[0] + p[1] * az[1] + p[2] * az[2];
  }
  // one unit long, resting on y = 0
  let minX = Infinity, maxX = -Infinity, minY = Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const i of used) {
    minX = Math.min(minX, flat[i * 3]); maxX = Math.max(maxX, flat[i * 3]);
    minY = Math.min(minY, flat[i * 3 + 1]);
    minZ = Math.min(minZ, flat[i * 3 + 2]); maxZ = Math.max(maxZ, flat[i * 3 + 2]);
  }
  const s = 1 / (maxX - minX);
  for (let i = 0; i < flat.length; i += 3) {
    flat[i] = (flat[i] - (minX + maxX) / 2) * s; flat[i + 1] = (flat[i + 1] - minY) * s; flat[i + 2] = (flat[i + 2] - (minZ + maxZ) / 2) * s;
  }

  prim.getAttribute('POSITION').setArray(flat);
  const nor = prim.getAttribute('NORMAL').getArray().slice();
  for (let i = 0; i < nor.length; i += 3) {
    const n = [nor[i], nor[i + 1], nor[i + 2]];
    nor[i] = n[0] * ax[0] + n[1] * ax[1] + n[2] * ax[2];
    nor[i + 1] = n[0] * up[0] + n[1] * up[1] + n[2] * up[2];
    nor[i + 2] = n[0] * az[0] + n[1] * az[1] + n[2] * az[2];
  }
  prim.getAttribute('NORMAL').setArray(nor);
  prim.getIndices().setArray(new Uint32Array(kept));

  // colour only: the generated roughness map is not worth its download size
  const mr = mat.getMetallicRoughnessTexture();
  mat.setMetallicRoughnessTexture(null).setMetallicFactor(0.2).setRoughnessFactor(0.5).setDoubleSided(true);
  mr?.dispose();
  await doc.transform(
    prune(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.12, error: 0.004 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  await io.write(`${OUT}sprig.glb`, doc);
  report('sprig.glb', doc);
}

// Eigenvectors of a symmetric 3x3 matrix by Jacobi rotation, sorted by eigenvalue, largest first.
function eigenvectors(A) {
  const a = A.map((r) => r.slice());
  const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 60; sweep++) {
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (Math.abs(a[p][q]) < 1e-14) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) { const kp = a[k][p], kq = a[k][q]; a[k][p] = c * kp - s * kq; a[k][q] = s * kp + c * kq; }
      for (let k = 0; k < 3; k++) { const pk = a[p][k], qk = a[q][k]; a[p][k] = c * pk - s * qk; a[q][k] = s * pk + c * qk; }
      for (let k = 0; k < 3; k++) { const kp = V[k][p], kq = V[k][q]; V[k][p] = c * kp - s * kq; V[k][q] = s * kp + c * kq; }
    }
  }
  return [0, 1, 2].sort((i, j) => a[j][j] - a[i][i]).map((i) => [V[0][i], V[1][i], V[2][i]]);
}
