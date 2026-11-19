import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Bottle, SoilBag } from './Products.jsx';
import { StudioLight } from './Stage.jsx';

// A single product you can turn by hand. Zoom and pan are off so page scrolling is never hijacked.
export default function ProductViewer({ product, active, reduced }) {
  const liquid = product === 'liquid';
  return (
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
  );
}
