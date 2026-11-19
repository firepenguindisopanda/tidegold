import { Component, forwardRef } from 'react';
import { assets, useBakedTextures } from './assets.js';
import { BOTTLE, GEN_BOTTLE } from '../lib/dims.js';
import { useBagGeometry, useBottleGeometry, useSprigObject } from './models.js';

// Shows the code-built version of a product if its generated model fails to load.
class ModelFallback extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.warn('Generated model failed to load, using the code-built one.', error); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

// TideGold Liquid, 1 L: satin HDPE bottle, printed gold label with foil swoosh, ribbed cap.
// The bottle shape is an AI-generated model; the code-built bottle and cap are the fallback.
// The label is always the site's own artwork, wrapped around the body.
function BottleLabel({ y }) {
  const { bottlePhoto } = useBakedTextures();
  return (
    <mesh position-y={y} renderOrder={1}>
      <cylinderGeometry args={[BOTTLE.labelR, BOTTLE.labelR, BOTTLE.labelH, 160, 1, true, Math.PI, Math.PI * 2]} />
      <meshPhysicalMaterial
        map={assets.labelPhoto(bottlePhoto.image)}
        roughnessMap={assets.labelPhotoFoil}
        metalnessMap={assets.labelPhotoFoil}
        roughness={1}
        metalness={1}
        alphaTest={0.5}
        polygonOffset
        polygonOffsetFactor={-4}
      />
    </mesh>
  );
}

function GeneratedBottle() {
  const geometry = useBottleGeometry();
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow dispose={null}>
        <meshPhysicalMaterial vertexColors roughness={0.6} clearcoat={0.12} clearcoatRoughness={0.7} />
      </mesh>
      <BottleLabel y={GEN_BOTTLE.labelY} />
    </>
  );
}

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
// The crumpled shape is an AI-generated model; the code-built bag is the fallback.
function BagMesh({ geometry }) {
  const { bagBump, bagPhoto } = useBakedTextures();
  return (
    <mesh geometry={geometry} castShadow receiveShadow dispose={null}>
      <meshStandardMaterial map={assets.bagPhotoAtlas(bagPhoto.image)} bumpMap={bagBump} bumpScale={2.4} roughness={0.9} metalness={0} />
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
const GeneratedSprig = () => <primitive object={useSprigObject()} dispose={null} />;

export function Sprig({ seed = 1000, ...props }) {
  return (
    <group {...props}>
      <ModelFallback fallback={<CodeSprig seed={seed} />}>
        <GeneratedSprig />
      </ModelFallback>
    </group>
  );
}
