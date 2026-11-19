import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Bottle, SoilBag } from './Products.jsx';
import { StudioLight } from './Stage.jsx';

// Keeps the callout labels (plain HTML laid over the canvas) pinned to their points on the product.
// A callout with a `normal` fades out while that side faces away from the camera.
function CalloutTracker({ items, nodes }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    items.forEach((c, i) => {
      const el = nodes.current[i];
      if (!el) return;
      let hidden = false;
      if (c.normal) {
        v.set(...c.position).sub(camera.position).normalize();
        hidden = -(v.x * c.normal[0] + v.y * c.normal[1] + v.z * c.normal[2]) < 0.25;
      }
      v.set(...c.position).project(camera);
      el.style.transform = `translate3d(${(((v.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - v.y) / 2) * size.height).toFixed(1)}px, 0)`;
      el.classList.toggle('is-hidden', hidden);
    });
  });
  return null;
}

const CALLOUTS = {
  liquid: [
    { position: [0, 1.5, 0], side: 'left', text: '1 L bottle' },
    { position: [0.02, 0.9, 0.31], normal: [0, 0, 1], side: 'right', text: 'Seaweed-based plant tonic' },
  ],
  soil: [
    { position: [0, 2.4, 0], side: 'left', text: '20 kg bag' },
    { position: [0.45, 1.25, 0.32], normal: [0, 0, 1], side: 'right', text: 'Composted sargassum soil conditioner' },
  ],
};

// A single product you can turn by hand. Zoom and pan are off so page scrolling is never hijacked.
export default function ProductViewer({ product, active, reduced }) {
  const liquid = product === 'liquid';
  const callouts = CALLOUTS[product];
  const nodes = useRef([]);
  return (
    <>
    <Canvas
      className="viewer__canvas"
      dpr={[1, 1.75]}
      frameloop={!active || reduced ? 'demand' : 'always'} // off screen it still draws once, which prepares its shaders
      camera={{ fov: 26, near: 0.1, far: 40, position: liquid ? [0.9, 1.25, 5.4] : [1.2, 1.7, 7.6] }}
      gl={{ antialias: true, alpha: true }}
      fallback={null}
      key={product}
    >
      <StudioLight shadows={false} />
      {liquid ? <Bottle rotation-y={-0.25} /> : <SoilBag rotation-y={-0.2} />}
      <CalloutTracker items={callouts} nodes={nodes} />
      <ContactShadows position-y={0.001} scale={7} far={3} blur={2.4} opacity={0.6} resolution={512} frames={1} color="#001415" />
      <OrbitControls
        makeDefault
        target={liquid ? [0, 0.86, 0] : [0, 1.2, 0]}
        enableZoom={false}
        enablePan={false}
        minPolarAngle={Math.PI * 0.28}
        maxPolarAngle={Math.PI * 0.53}
        autoRotate={active && !reduced} // off screen it must sit still, or it would keep redrawing
        autoRotateSpeed={1.1}
        enableDamping
      />
    </Canvas>
    <div className="pins" aria-hidden="true" key={`pins-${product}`}>
      {callouts.map((c, i) => (
        <div className="pins__at is-hidden" key={c.text} ref={(el) => { nodes.current[i] = el; }}>
          <div className={`pin3d pin3d--${c.side}`}><i /><span>{c.text}</span></div>
        </div>
      ))}
    </div>
    </>
  );
}
