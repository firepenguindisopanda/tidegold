// Turns the raw models into small web-ready files in public/models.
// Run with: npm run models   (after `npm run blender` if the Blender models changed)
//
// Bottle: the user's sculpt, cleaned and printed by scripts/blender/build-bottle.py; textures to webp.
// Bag: the user's sculpt, sized and unwrapped by scripts/blender/build-bag.py; only compressed here.
// Sprig: AI-generated (model-inputs/generated). Keeps shape and colour, cuts away the patch of stone
//        shadow that came with it, and lays it flat.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { cloneDocument, weld, simplify, prune, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { statSync } from 'node:fs';

const root = fileURLToPath(new URL('..', import.meta.url));
const SRC = `${root}model-inputs/generated/`;
const OUT = `${root}public/models/`;
const BLENDER = process.env.BLENDER_OUT || `${root}model-inputs/blender/`;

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

const report = (name, doc) => {
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const kb = Math.round(statSync(`${OUT}${name}`).size / 1024);
  console.log(`${name}: ${prim.getIndices().getCount() / 3} triangles, ${kb} KB`);
};

/* ---------- Bottle: the sculpt, cleaned and printed in Blender ---------- */
// scripts/blender/build-bottle.py writes it at the site's size with its own printed texture: the
// label art stays at 4096 so the print is sharp; roughness/metal (foil) at 1024.
{
  const doc = await io.read(`${BLENDER}bottle.glb`);
  await doc.transform(
    prune(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.25, error: 0.0005 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^baseColorTexture$/, resize: [4096, 4096], quality: 90 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^metallicRoughnessTexture$/, resize: [1024, 1024], quality: 90 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high', quantizeNormal: 10, quantizeTexcoord: 16 }),
  );
  await io.write(`${OUT}bottle.glb`, doc);
  report('bottle.glb', doc);
}

/* ---------- Bag: the sculpt, sized and unwrapped in Blender ---------- */
// scripts/blender/build-bag.py writes it already at the site's size, with normals and UVs for the
// site's bag artwork (drawn in the browser). Here it is only compressed.
{
  const doc = await io.read(`${BLENDER}bag.glb`);
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) prim.setMaterial(null);
  await doc.transform(
    prune(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.25, error: 0.0005 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high', quantizeNormal: 10, quantizeTexcoord: 14 }),
  );
  await io.write(`${OUT}bag.glb`, doc);
  report('bag.glb', doc);
}

/* ---------- Rock: Poly Haven scan, shaped in Blender ---------- */
// scripts/blender/build-rock.py writes it with its 4K scanned textures. Colour and surface detail are
// kept at 2048, the AO/roughness map at 1024.
{
  const doc = await io.read(`${BLENDER}rock.glb`);
  await doc.transform(
    prune(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.12, error: 0.002 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(baseColorTexture|normalTexture)$/, resize: [2048, 2048], quality: 68 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(metallicRoughnessTexture|occlusionTexture)$/, resize: [1024, 1024], quality: 70 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high', quantizeNormal: 10, quantizeTexcoord: 14 }),
  );
  await io.write(`${OUT}rock.glb`, doc);
  report('rock.glb', doc);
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
  await doc.transform(prune(), weld());
  await writeFarSprig(cloneDocument(doc), { data, info });
  await doc.transform(
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.25, error: 0.0015 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  await io.write(`${OUT}sprig.glb`, doc);
  report('sprig.glb', doc);
}

// `sprig-far`: a light copy for the mats drifting on the water (up to 14 at once). Texture seams stop the
// simplifier, so the colour moves from the texture onto the vertices and the seams are closed first.
async function writeFarSprig(doc, { data, info }) {
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const pos = prim.getAttribute('POSITION').getArray(), uv = prim.getAttribute('TEXCOORD_0').getArray();
  const linear = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const ids = new Map(), P = [], col = [], hits = [];
  const remap = new Uint32Array(pos.length / 3);
  for (let i = 0; i < remap.length; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], key = p.map((x) => Math.round(x * 1e5)).join();
    if (!ids.has(key)) { ids.set(key, ids.size); P.push(...p); col.push(0, 0, 0); hits.push(0); }
    const id = remap[i] = ids.get(key); hits[id]++;
    const px = Math.min(info.width - 1, Math.max(0, Math.floor(uv[i * 2] * info.width)));
    const py = Math.min(info.height - 1, Math.max(0, Math.floor(uv[i * 2 + 1] * info.height)));
    for (let k = 0; k < 3; k++) col[id * 3 + k] += linear(data[(py * info.width + px) * 3 + k]);
  }
  const buffer = doc.getRoot().listBuffers()[0];
  const attr = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  prim.setIndices(attr('SCALAR', Uint32Array.from(prim.getIndices().getArray(), (i) => remap[i])));
  prim.setAttribute('POSITION', attr('VEC3', new Float32Array(P)));
  prim.setAttribute('COLOR_0', attr('VEC3', Float32Array.from(col, (c, i) => c / hits[Math.floor(i / 3)])));
  prim.setAttribute('TEXCOORD_0', null).setAttribute('NORMAL', null);
  prim.getMaterial().setBaseColorTexture(null);
  await doc.transform(prune(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.07, error: 0.02 }));

  const q = prim.getAttribute('POSITION').getArray(), idx = prim.getIndices().getArray(), n = new Float32Array(q.length);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
    const e = [0, 1, 2].map((k) => q[b + k] - q[a + k]), f = [0, 1, 2].map((k) => q[c + k] - q[a + k]);
    const m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) n[v + k] += m[k];
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  prim.setAttribute('NORMAL', attr('VEC3', n));
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(`${OUT}sprig-far.glb`, doc);
  report('sprig-far.glb', doc);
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
