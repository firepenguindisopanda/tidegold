import { Component, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, MeshReflectorMaterial, useEnvironment } from '@react-three/drei';
import * as THREE from 'three';
import { assets, useBakedTextures, useStoneTextures } from './assets.js';
import { useRockObject } from './models.js';
import { lowPower } from '../lib/dims.js';
import { goldAt, heroScroll, invadeAt } from '../lib/heroScroll.js';

const CLEAR_WATER = new THREE.Color('#04403c');
const MURKY_WATER = new THREE.Color('#3b3413'); // sargassum-brown, while the mats are in

// Studio lighting: a real photo studio (Poly Haven HDRI "studio_small_09", CC0, dimmed to suit the dark
// stage) gives the softbox reflections; light panels on top set the mood: a warm key from the upper
// left as in the product photo, a teal rim, and an amber glow.
const STUDIO_HDR = `${import.meta.env.BASE_URL}hdri/studio.hdr`; // 512 x 256: the scene only ever sees it blurred
useEnvironment.preload({ files: STUDIO_HDR }); // download it alongside the models, not after them

export function StudioLight({ shadows = true }) {
  return (
    <>
      <Environment resolution={512} frames={1} environmentIntensity={1.1} files={STUDIO_HDR}>
        <Lightformer form="rect" intensity={9} color="#ffdcae" position={[-6, 5, 4]} scale={[7, 6, 1]} target={[0, 1, 0]} />
        <Lightformer form="rect" intensity={3.2} color="#8fe6d6" position={[6, 3, -4]} scale={[4, 7, 1]} target={[0, 1, 0]} />
        <Lightformer form="rect" intensity={1.6} color="#fff4e0" position={[0, 8, 1]} scale={[9, 9, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.4} color="#ffe2b0" position={[2.5, 1.2, 7]} scale={[1.2, 5, 1]} target={[0, 1, 0]} />
        <Lightformer form="ring" intensity={5} color="#f8a818" position={[-8, 3.5, -6]} scale={4} target={[0, 1, 0]} />
        <Lightformer form="rect" intensity={0.5} color="#0d5a52" position={[0, -4, 0]} scale={[12, 12, 1]} target={[0, 0, 0]} />
      </Environment>
      <directionalLight
        position={[-4.2, 6.5, 5]}
        intensity={3.4}
        color="#ffdcae"
        castShadow={shadows}
        shadow-mapSize={lowPower ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
        shadow-radius={6}
      >
        <orthographicCamera attach="shadow-camera" args={[-4.5, 4.5, 4.5, -4.5, 1, 22]} />
      </directionalLight>
      <directionalLight position={[5, 3, -5]} intensity={1.1} color="#7fe0cf" />
      <pointLight position={[-5, 3.2, -3]} intensity={26} color="#f8a818" decay={2} />
    </>
  );
}

// Code-built sandstone slab, shown if the scanned rock fails to load.
function CodeSlab(props) {
  const { stoneColor, stoneNormal } = useStoneTextures();
  return (
    <mesh geometry={assets.slab} position={[0.15, -0.5, 0.1]} receiveShadow castShadow {...props} dispose={null}>
      <meshStandardMaterial map={stoneColor} normalMap={stoneNormal} normalScale={[1.7, 1.7]} roughness={0.95} metalness={0} />
    </mesh>
  );
}

const ScannedRock = (props) => <primitive object={useRockObject()} {...props} dispose={null} />;

class RockFallback extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.warn('Rock model failed to load, using the code-built slab.', error); }
  render() { return this.state.failed ? <CodeSlab {...this.props} /> : <ScannedRock {...this.props} />; }
}

// The stone the products stand on: a scanned sandstone boulder (see useRockObject).
export function StoneSlab(props) {
  return <RockFallback {...props} />;
}

// Dark water with slow ripples. With `reflect` set it mirrors the scene; otherwise it only reflects the lights.
export function Water({ animate = true, reflect = 1024 }) {
  const normal = useBakedTextures().waterNormal;
  const mesh = useRef();
  useFrame((_, dt) => {
    if (!animate) return;
    mesh.current?.material.color.lerpColors(CLEAR_WATER, MURKY_WATER, invadeAt(heroScroll.live) * 0.75);
    normal.offset.x += dt * 0.012;
    normal.offset.y += dt * 0.02;
  });
  return (
    <mesh ref={mesh} rotation-x={-Math.PI / 2} position-y={-0.74}>
      <planeGeometry args={[70, 70]} />
      {reflect ? (
        <MeshReflectorMaterial
          key={reflect}
          resolution={reflect}
          mirror={0.7}
          blur={[260, 80]}
          mixBlur={1}
          mixStrength={18}
          depthScale={0}
          color="#04403c"
          roughness={0.55}
          metalness={0.5}
          normalMap={normal}
          normalScale={[0.5, 0.5]}
          distortionMap={normal}
          distortion={0.08}
        />
      ) : (
        <meshStandardMaterial color="#04403c" roughness={0.22} metalness={0.6} normalMap={normal} normalScale={[0.5, 0.5]} />
      )}
    </mesh>
  );
}

// Gold dust drifting up through the light
export function Motes({ count = 320, animate = true }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      a[i * 3] = (Math.random() - 0.5) * 14;
      a[i * 3 + 1] = Math.random() * 6 - 0.5;
      a[i * 3 + 2] = (Math.random() - 0.5) * 10 - 1;
    }
    return a;
  }, [count]);
  useFrame((state, dt) => {
    if (!animate || !ref.current) return;
    const attr = ref.current.geometry.attributes.position;
    const a = attr.array, t = state.clock.elapsedTime;
    // the dust swirls up faster and brighter at the story's two "gold" moments
    const gold = goldAt(heroScroll.live);
    ref.current.material.size = 0.055 * (1 + gold * 1.3);
    ref.current.material.opacity = 0.75 + gold * 0.25;
    const lift = 1 + gold * 7;
    for (let i = 0; i < count; i++) {
      a[i * 3 + 1] += dt * (0.04 + (i % 7) * 0.01) * lift;
      a[i * 3] += Math.sin(t * 0.3 + i) * dt * 0.02;
      if (a[i * 3 + 1] > 5.5) a[i * 3 + 1] = -0.5;
    }
    attr.needsUpdate = true;
  });
  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.055}
        map={assets.dot}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        opacity={0.75}
        color={[1.6, 1.3, 0.8]}
      />
    </points>
  );
}
