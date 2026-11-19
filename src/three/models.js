// AI-generated product shapes (see scripts/prepare-models.mjs), loaded from public/models.
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { BAG } from '../lib/dims.js';

const url = (name) => `${import.meta.env.BASE_URL}models/${name}.glb`;
const BAG_URL = url('bag');
const SPRIG_URL = url('sprig');
const BOTTLE_URL = url('bottle');
const load = (u) => useGLTF(u, false, true); // no Draco (it would need a CDN); the Meshopt decoder is bundled

// start both downloads as soon as the 3D code arrives
useGLTF.preload(BAG_URL, false, true);
useGLTF.preload(SPRIG_URL, false, true);
useGLTF.preload(BOTTLE_URL, false, true);

const firstMesh = (scene) => {
  let mesh = null;
  scene.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
  return mesh;
};

// Paints the site's own bag artwork onto the generated shape. The artwork is one strip that wraps the
// bag (u = 0.5 is the centre of the front, u = 0 the back seam), so each triangle is projected flat
// from the front or from the back, whichever way it faces.
function bagArtworkUVs(geo) {
  const p = geo.attributes.position.array;
  const uv = new Float32Array((p.length / 3) * 2);
  for (let t = 0; t < p.length / 9; t++) {
    const o = t * 9;
    const nz = (p[o + 3] - p[o]) * (p[o + 7] - p[o + 1]) - (p[o + 4] - p[o + 1]) * (p[o + 6] - p[o]); // z of the face normal
    const us = [0, 1, 2].map((k) => {
      const x = p[o + k * 3];
      return nz >= 0 ? 0.5 + x / BAG.P : (1 - x / BAG.P) % 1;
    });
    if (Math.max(...us) - Math.min(...us) > 0.5) us.forEach((u, k) => { if (u < 0.5) us[k] = u + 1; }); // triangle on the back seam
    for (let k = 0; k < 3; k++) {
      uv[(t * 3 + k) * 2] = us[k];
      uv[(t * 3 + k) * 2 + 1] = p[o + k * 3 + 1] / BAG.H;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// The files store compressed integer positions plus a transform. This expands them to plain numbers
// in scene units and adds smooth normals.
function plainGeometry(mesh) {
  mesh.updateWorldMatrix(true, false);
  const src = mesh.geometry.attributes.position;
  const pos = new Float32Array(src.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < src.count; i++) v.fromBufferAttribute(src, i).applyMatrix4(mesh.matrixWorld).toArray(pos, i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (mesh.geometry.attributes.color) geo.setAttribute('color', mesh.geometry.attributes.color);
  geo.setIndex(mesh.geometry.index);
  geo.computeVertexNormals();
  return geo;
}

const bottleCache = new WeakMap();

// Generated bottle with its cap: body radius 0.5, standing on y = 0 (the same units as the code-built one).
// Vertex colours carry the body and cap tones.
export function useBottleGeometry() {
  const { scene } = load(BOTTLE_URL);
  return useMemo(() => {
    if (!bottleCache.has(scene)) bottleCache.set(scene, plainGeometry(firstMesh(scene)));
    return bottleCache.get(scene);
  }, [scene]);
}

const bagCache = new WeakMap();

// Generated crumpled bag, sized to BAG.W x BAG.H and standing on y = 0, with UVs for the bag artwork.
export function useBagGeometry() {
  const { scene } = load(BAG_URL);
  return useMemo(() => {
    if (bagCache.has(scene)) return bagCache.get(scene);
    const smooth = plainGeometry(firstMesh(scene));
    const geo = bagArtworkUVs(smooth.toNonIndexed());
    bagCache.set(scene, geo);
    return geo;
  }, [scene]);
}

// Generated sargassum sprig: lies flat on y = 0, one unit long along X. Each caller gets its own copy.
export function useSprigObject() {
  const { scene } = load(SPRIG_URL);
  return useMemo(() => {
    const copy = scene.clone();
    copy.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.material.color.setScalar(1.5); // the generated colour has shading baked in; lift it back to sargassum gold
    });
    return copy;
  }, [scene]);
}
