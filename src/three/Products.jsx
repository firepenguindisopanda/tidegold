import { Component, forwardRef } from 'react';
import { assets, useBakedTextures } from './assets.js';
import { BOTTLE } from '../lib/dims.js';
import { useBagGeometry, useBottleObject, useSprigObject } from './models.js';

// Shows the code-built version of a product if its generated model fails to load.
class ModelFallback extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.warn('Generated model failed to load, using the code-built one.', error); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

// TideGold Liquid, 1 L: satin HDPE bottle, printed gold label with foil swoosh, ribbed cap.
// The bottle is a sculpt cleaned and printed in Blender (its label is the site's own artwork, baked in);
// the code-built bottle with a drawn label wrapped round it is the fallback.
function BottleLabel({ y }) {
  return (
    <mesh position-y={y} renderOrder={1}>
      <cylinderGeometry args={[BOTTLE.labelR, BOTTLE.labelR, BOTTLE.labelH, 160, 1, true, Math.PI, Math.PI * 2]} />
      <meshPhysicalMaterial
        map={assets.label}
        roughnessMap={assets.labelFoil}
        metalnessMap={assets.labelFoil}
        roughness={1}
        metalness={1}
        alphaTest={0.5}
        polygonOffset
        polygonOffsetFactor={-4}
      />
    </mesh>
  );
}

const GeneratedBottle = () => <primitive object={useBottleObject()} dispose={null} />;

function CodeBottle() {
  return (
    <>
      <mesh geometry={assets.bottleBody} castShadow receiveShadow>
        <meshPhysicalMaterial color="#075049" roughness={0.6} clearcoat={0.12} clearcoatRoughness={0.7} />
      </mesh>
      <BottleLabel y={BOTTLE.labelY} />
      <mesh geometry={assets.bottleCap} position-y={2.535} castShadow>
        <meshPhysicalMaterial color="#06433d" roughness={0.58} clearcoat={0.1} clearcoatRoughness={0.7} />
      </mesh>
    </>
  );
}

export const Bottle = forwardRef(function Bottle(props, ref) {
  return (
    <group ref={ref} {...props} dispose={null}>
      <group scale={BOTTLE.scale}>
        <ModelFallback fallback={<CodeBottle />}>
          <GeneratedBottle />
        </ModelFallback>
      </group>
    </group>
  );
});

// TideGold Soil, 20 kg: kraft bag carrying the site's own artwork.
// The bag is a sculpt sized and unwrapped in Blender; the code-built bag is the fallback.
function BagMesh({ geometry }) {
  const { bagNormal } = useBakedTextures();
  return (
    <mesh geometry={geometry} castShadow receiveShadow dispose={null}>
      <meshStandardMaterial map={assets.bagAtlas} normalMap={bagNormal} normalScale={[1.1, 1.1]} roughness={0.88} metalness={0} />
    </mesh>
  );
}
const GeneratedBag = () => <BagMesh geometry={useBagGeometry()} />;
const CodeBag = () => <BagMesh geometry={assets.bag} />;

export const SoilBag = forwardRef(function SoilBag(props, ref) {
  return (
    <group ref={ref} {...props} dispose={null}>
      <ModelFallback fallback={<CodeBag />}>
        <GeneratedBag />
      </ModelFallback>
    </group>
  );
});

// Sargassum sprig lying flat, about one unit long along X before `scale`.
function CodeSprig({ seed }) {
  const g = assets.sprig(seed);
  return (
    <group rotation={[-Math.PI / 2, 0, -Math.PI / 2]} scale={0.75} dispose={null}>
      <mesh geometry={g.frond} castShadow>
        <meshStandardMaterial color="#b8730f" roughness={0.5} metalness={0.25} />
      </mesh>
      <mesh geometry={g.berries} castShadow>
        <meshStandardMaterial color="#f2a516" roughness={0.28} metalness={0.3} emissive="#4a2600" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}
const GeneratedSprig = ({ far }) => <primitive object={useSprigObject(far)} dispose={null} />;

export function Sprig({ seed = 1000, far = false, ...props }) {
  return (
    <group {...props}>
      <ModelFallback fallback={<CodeSprig seed={seed} />}>
        <GeneratedSprig far={far} />
      </ModelFallback>
    </group>
  );
}
