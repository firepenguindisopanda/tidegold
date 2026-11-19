// Product geometry, modelled in code to follow the shapes in TideGold.png.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BAG } from '../lib/dims.js';
import { rng, fbm, ridge, clamp, smoothstep, lerp } from '../lib/noise.js';

// Recompute normals, then average them across vertices that share a position.
// Removes shading seams where a surface was built from separate vertex blocks.
export function smoothNormals(geo) {
  geo.computeVertexNormals();
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const acc = new Map();
  const key = (i) => `${Math.round(pos.getX(i) * 2e3)},${Math.round(pos.getY(i) * 2e3)},${Math.round(pos.getZ(i) * 2e3)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    const a = acc.get(k) || [0, 0, 0];
    a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i);
    acc.set(k, a);
  }
  for (let i = 0; i < pos.count; i++) {
    const a = acc.get(key(i));
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    nor.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  nor.needsUpdate = true;
  return geo;
}

/* ---------- Bottle (radius 0.5, about 2.86 tall with cap) ---------- */
export function bottleBodyGeometry() {
  const pts = [];
  const add = (r, y) => pts.push(new THREE.Vector2(r, y));
  add(0, 0.02); add(0.3, 0.012); add(0.42, 0);
  for (let i = 1; i <= 8; i++) { // base fillet
    const a = (i / 8) * (Math.PI / 2);
    add(0.43 + Math.sin(a) * 0.07, 0.07 - Math.cos(a) * 0.07);
  }
  // moulded seam above the base, as on the bottle in the photo
  add(0.5, 0.3); add(0.494, 0.312); add(0.494, 0.326); add(0.5, 0.338);
  add(0.5, 2.06);
  const shoulder = new THREE.CubicBezierCurve(
    new THREE.Vector2(0.5, 2.06), new THREE.Vector2(0.5, 2.3),
    new THREE.Vector2(0.4, 2.4), new THREE.Vector2(0.272, 2.43)
  );
  shoulder.getPoints(26).slice(1).forEach((p) => pts.push(p));
  // neck, collar ring, thread stub
  add(0.262, 2.45); add(0.262, 2.47); add(0.296, 2.478); add(0.3, 2.5); add(0.296, 2.522);
  add(0.255, 2.53); add(0.25, 2.6); add(0, 2.6);
  return new THREE.LatheGeometry(pts, 160);
}

export function bottleCapGeometry() {
  const pts = [
    [0, 0.3], [0.2, 0.3], [0.245, 0.296], [0.266, 0.284], [0.275, 0.262],
    [0.275, 0.2], [0.275, 0.14], [0.275, 0.08], [0.275, 0.034], [0.266, 0.02], [0.262, 0], [0.2, 0],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 240);
  const p = geo.attributes.position;
  const RIBS = 60;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.27 || y < 0.03 || y > 0.27) continue;
    const a = Math.atan2(z, x);
    const rib = Math.pow(0.5 + 0.5 * Math.cos(a * RIBS), 0.6);
    const fade = smoothstep(0.03, 0.06, y) * (1 - smoothstep(0.24, 0.27, y));
    const k = 1 + (rib - 0.5) * 0.034 * fade;
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  return smoothNormals(geo);
}

/* ---------- Soil bag: a closed sleeve whose cross-section is a rounded rectangle ---------- */
// Walks the perimeter from the back seam: back, left side, front, right side, back.
const SEG = [BAG.a, BAG.c, BAG.b, BAG.c, 2 * BAG.a, BAG.c, BAG.b, BAG.c, BAG.a];
const SEG_END = SEG.reduce((acc, l) => (acc.push((acc.at(-1) || 0) + l / BAG.P), acc), []);

function ringPoint(u, hw, hd, out) {
  const r = Math.min(BAG.R, hd * 0.92, hw * 0.92);
  let s = 0;
  while (s < 8 && u > SEG_END[s]) s++;
  const start = s === 0 ? 0 : SEG_END[s - 1];
  const f = clamp((u - start) / (SEG_END[s] - start), 0, 1);
  const cx = hw - r, cz = hd - r;
  const arc = (ox, oz, a0) => {
    const a = a0 - f * (Math.PI / 2);
    out.nx = Math.cos(a); out.nz = Math.sin(a);
    out.x = ox + r * out.nx; out.z = oz + r * out.nz;
  };
  switch (s) {
    case 0: out.x = -f * cx; out.z = -hd; out.nx = 0; out.nz = -1; break;
    case 1: arc(-cx, -cz, -Math.PI / 2); break;
    case 2: out.x = -hw; out.z = -cz + f * 2 * cz; out.nx = -1; out.nz = 0; break;
    case 3: arc(-cx, cz, Math.PI); break;
    case 4: out.x = -cx + f * 2 * cx; out.z = hd; out.nx = 0; out.nz = 1; break;
    case 5: arc(cx, cz, Math.PI / 2); break;
    case 6: out.x = hw; out.z = cz - f * 2 * cz; out.nx = 1; out.nz = 0; break;
    case 7: arc(cx, -cz, 0); break;
    default: out.x = cx - f * cx; out.z = -hd; out.nx = 0; out.nz = -1;
  }
  return out;
}

export function bagGeometry(detail = 1) {
  const NU = Math.round(220 * detail), NV = Math.round(150 * detail);
  const { W, H, D } = BAG;
  const pos = new Float32Array((NU + 1) * (NV + 1) * 3);
  const uv = new Float32Array((NU + 1) * (NV + 1) * 2);
  const o = { x: 0, z: 0, nx: 0, nz: 0 };
  const SEAL = 0.9; // above this the bag is a flat crimped fin

  for (let j = 0; j <= NV; j++) {
    const t = j / NV;
    const y = t * H;
    const foot = 0.9 + 0.1 * smoothstep(0, 0.035, t);
    const belly = Math.sin(Math.PI * clamp(t / SEAL, 0, 1));
    const hw = (W / 2) * (0.972 + 0.028 * belly) * (0.955 + 0.045 * smoothstep(0, 0.03, t));
    const taper = smoothstep(0.42, SEAL - 0.012, t);
    let hd = lerp((D / 2) * foot, 0.011, taper);
    if (j === NV) hd = 0.002;
    const sealed = smoothstep(SEAL - 0.05, SEAL, t);

    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      ringPoint(u, hw, hd, o);
      let { x, z } = o;
      const nxn = x / hw;
      // the filling pushes the faces out
      const bulge = 0.085 * Math.pow(Math.max(0, 1 - nxn * nxn), 0.75) * Math.pow(belly, 0.8) * (1 - taper * 0.9);
      z += o.nz * bulge;
      // crumples and creases, fading out on the sealed fin
      const a = u * Math.PI * 2;
      const px = Math.cos(a) * 1.6, pz = Math.sin(a) * 1.6;
      const crumple = (fbm(px * 1.1, y * 1.1, pz * 1.1, 3) * 0.05
        + (ridge(px * 1.7 + 3, y * 1.2, pz * 1.7) - 0.5) * 0.035) * (1 - sealed) * smoothstep(0, 0.06, t) * clamp(hd / 0.13, 0, 1);
      x += o.nx * crumple; z += o.nz * crumple;
      // gentle ripple along the fin, and a sag where the bag folds under the seal
      if (sealed > 0) z += sealed * 0.012 * Math.sin(x * 9 + 0.6);
      const k = (j * (NU + 1) + i) * 3;
      pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
      const q = (j * (NU + 1) + i) * 2;
      uv[q] = u; uv[q + 1] = t;
    }
  }
  const idx = [];
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return smoothNormals(geo);
}

/* ---------- Sandstone slab: rounded box, roughened with noise ---------- */
export function slabGeometry(w = 6.6, h = 1.0, d = 3.6, detail = 1) {
  const seg = (n) => Math.max(4, Math.round(n * 15 * detail));
  const geo = new THREE.BoxGeometry(w, h, d, seg(w), seg(h) + 6, seg(d));
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  const r = 0.16;
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  const v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const face = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    // flat-projected UVs per face, so the texture is not stretched
    if (face[1] > 0.5) uv.setXY(i, v.x / 7 + 0.5, v.z / 7 + 0.3);
    else if (face[2] > 0.5) uv.setXY(i, v.x / 7 + 0.5, v.y / 7 + 0.78);
    else uv.setXY(i, v.z / 7 + 0.5, v.y / 7 + 0.93);
    // round the edges
    q.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    v.sub(q);
    if (v.lengthSq() > 1e-10) v.setLength(r);
    const dir = v.clone().normalize();
    v.add(q);
    // rough, chipped surface; the top stays flat enough for products to sit on
    const top = smoothstep(h / 2 - 0.12, h / 2, v.y);
    const edge = 1 - top * 0.86;
    const chip = Math.max(0, ridge(v.x * 0.9 + 5, v.y * 1.6, v.z * 0.9) - 0.55) * 0.75;
    // broken, faceted sides: broad lumps, sharp fracture ridges and fine roughness
    const rough = fbm(v.x * 1.5, v.y * 2.4, v.z * 1.5, 4) * 0.24 + (ridge(v.x * 2.3, v.y * 3.1 + 2, v.z * 2.3) - 0.5) * 0.09
      + fbm(v.x * 6, v.y * 7, v.z * 6, 2) * 0.04;
    v.addScaledVector(dir, (rough - chip) * edge + fbm(v.x * 3, 9, v.z * 3, 3) * 0.012 * top);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return smoothNormals(geo);
}

/* ---------- Sargassum sprig: branching stem, blades and air bladders ---------- */
export function sprigGeometries(seed = 1000) {
  const rnd = rng(seed);
  const stems = [], leaves = [], berries = [];
  const pts = [];
  for (let i = 0; i <= 7; i++) pts.push(new THREE.Vector3((rnd() - 0.5) * 0.14, i * 0.19, (rnd() - 0.5) * 0.1));
  const main = new THREE.CatmullRomCurve3(pts);
  stems.push(new THREE.TubeGeometry(main, 48, 0.015, 7, false));
  const leafBase = new THREE.SphereGeometry(1, 10, 6);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let b = 0; b < 10; b++) {
    const t = 0.08 + b * 0.09;
    const p0 = main.getPoint(t);
    const side = b % 2 ? 1 : -1;
    const reach = (0.3 + rnd() * 0.16) * (1 - t * 0.45);
    const p2 = p0.clone().add(new THREE.Vector3(side * reach, 0.14 + rnd() * 0.1, (rnd() - 0.5) * 0.22));
    const p1 = p0.clone().lerp(p2, 0.5).add(new THREE.Vector3(0, 0.06, 0));
    const br = new THREE.CatmullRomCurve3([p0, p1, p2]);
    stems.push(new THREE.TubeGeometry(br, 14, 0.008, 5, false));
    for (let l = 0; l < 8; l++) {
      const lt = 0.14 + l * 0.115;
      const lp = br.getPoint(lt);
      const tan = br.getTangent(lt);
      const dir = tan.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), (l % 2 ? 1 : -1) * (0.75 + rnd() * 0.3)).normalize();
      q.setFromUnitVectors(up, dir);
      const len = 0.045 + rnd() * 0.03;
      m4.compose(lp.clone().addScaledVector(dir, len * 0.8), q, new THREE.Vector3(0.011, len, 0.004));
      leaves.push(leafBase.clone().applyMatrix4(m4));
    }
    for (let k = 0; k < 2; k++) {
      if (rnd() < 0.25) continue;
      const bp = br.getPoint(0.4 + k * 0.42).add(new THREE.Vector3(0, -0.028, 0.022));
      berries.push(new THREE.SphereGeometry(0.027 + rnd() * 0.012, 14, 10).translate(bp.x, bp.y, bp.z));
    }
  }
  return {
    frond: mergeGeometries([...stems, ...leaves]),
    berries: mergeGeometries(berries),
  };
}
