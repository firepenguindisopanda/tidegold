// Product models, loaded from public/models: bottle (a sculpt cleaned and printed by
// scripts/blender/build-bottle.py), bag (a sculpt, scripts/blender/build-bag.py), rock (Poly Haven scan,
// scripts/blender/build-rock.py) and sprig (AI-generated, scripts/prepare-models.mjs).
import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const url = (name) => `${import.meta.env.BASE_URL}models/${name}.glb`;
const BAG_URL = url('bag');
const SPRIG_URL = url('sprig');
const SPRIG_FAR_URL = url('sprig-far');
const BOTTLE_URL = url('bottle');
const ROCK_URL = url('rock');
const load = (u) => useGLTF(u, false, true); // no Draco (it would need a CDN); the Meshopt decoder is bundled

// start the downloads as soon as the 3D code arrives
useGLTF.preload(BAG_URL, false, true);
useGLTF.preload(SPRIG_URL, false, true);
useGLTF.preload(SPRIG_FAR_URL, false, true);
useGLTF.preload(BOTTLE_URL, false, true);
useGLTF.preload(ROCK_URL, false, true);

const firstMesh = (scene) => {
  let mesh = null;
  scene.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
  return mesh;
};

// The files store compressed integer positions plus a transform. This expands them to plain numbers
// in scene units, keeping the model's own normals (with its hard edges), vertex colours and UVs.
function plainGeometry(mesh) {
  mesh.updateWorldMatrix(true, false);
  const { position: src, normal: srcN, color, uv } = mesh.geometry.attributes;
  const pos = new Float32Array(src.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < src.count; i++) v.fromBufferAttribute(src, i).applyMatrix4(mesh.matrixWorld).toArray(pos, i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (srcN) {
    const nor = new Float32Array(src.count * 3);
    const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i < src.count; i++) v.fromBufferAttribute(srcN, i).applyMatrix3(nm).normalize().toArray(nor, i * 3);
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  }
  if (color) geo.setAttribute('color', color);
  if (uv) geo.setAttribute('uv', uv);
  geo.setIndex(mesh.geometry.index);
  if (!srcN) geo.computeVertexNormals();
  return geo;
}

// TideGold Liquid, printed: body radius 0.5, standing on y = 0. Its own material carries the teal
// plastic, the label (sharp at 4096 px) and the gold foil as metal. Each caller gets its own copy.
export function useBottleObject() {
  const { scene } = load(BOTTLE_URL);
  return useMemo(() => {
    const copy = scene.clone();
    copy.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const m = o.material;
      if (m.map) m.map.anisotropy = 16;
    });
    return copy;
  }, [scene]);
}

const bagCache = new WeakMap();

// Kraft bag (scripts/blender/build-bag.py), BAG.W x BAG.H, standing on y = 0. Its UVs follow the
// bag artwork: u = 0.5 is the centre of the front, u = 0 the back seam, v = height / BAG.H.
export function useBagGeometry() {
  const { scene } = load(BAG_URL);
  return useMemo(() => {
    if (!bagCache.has(scene)) bagCache.set(scene, plainGeometry(firstMesh(scene)));
    return bagCache.get(scene);
  }, [scene]);
}

// Generated sargassum sprig: lies flat on y = 0, one unit long along X. Each caller gets its own copy.
// `far` picks the light version (about a seventh of the triangles) used for the mats out on the water.
export function useSprigObject(far = false) {
  const { scene } = load(far ? SPRIG_FAR_URL : SPRIG_URL);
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

// Sandstone the products stand on: Poly Haven scan "namaqualand_boulder_05" (CC0), flattened on top
// and sized in Blender (scripts/blender/build-rock.py). Top at y = 0. Each caller gets its own copy.
export function useRockObject() {
  const { scene } = load(ROCK_URL);
  return useMemo(() => {
    const copy = scene.clone();
    copy.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const m = o.material;
      m.roughness = 1; // the scan's own roughness map does the work
      m.envMapIntensity = 0.8;
      [m.map, m.normalMap, m.roughnessMap, m.aoMap].forEach((t) => { if (t) t.anisotropy = 8; });
    });
    return copy;
  }, [scene]);
}
