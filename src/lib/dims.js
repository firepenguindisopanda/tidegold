// Shared product dimensions (scene units). Proportions follow TideGold.png.
const W = 1.8, H = 2.46, D = 0.62, R = 0.2;
const a = W / 2 - R;          // half of a flat face
const b = D - 2 * R;          // flat part of a side
const c = (Math.PI * R) / 2;  // one rounded corner

export const BAG = { W, H, D, R, a, b, c, P: 4 * a + 2 * b + 4 * c };

// Bottle is modelled at radius 0.5 then scaled down
export const BOTTLE = { scale: 0.6, labelY: 1.545, labelH: 1.02, labelR: 0.5035 };
// The generated bottle's shoulder starts a little lower (see the figures `npm run models` prints)
export const GEN_BOTTLE = { labelY: 1.522 };

export const lowPower = typeof window !== 'undefined'
  && (window.matchMedia('(max-width: 720px)').matches || (navigator.hardwareConcurrency || 8) <= 4);
