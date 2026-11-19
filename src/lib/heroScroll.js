import { clamp, lerp, smoothstep } from './noise.js';

// The story stage writes its scroll position here; the 3D scene reads it every frame.
//   progress  0..1 through the whole stage
//   beat      index of the chapter on screen, `local` 0..1 through that chapter
//   s         continuous chapter position: holds at a whole number, then glides to the next one
//   live      `s` after the camera's smoothing (written by the 3D scene)
//   opened    true once the loading curtain lifts, which starts the camera's push-in
export const heroScroll = { progress: 0, beat: 0, local: 0, s: 0, live: 0, opened: true };

const bump = (s, centre, width) => 1 - smoothstep(0, width, Math.abs(s - centre));

// How the scene changes along the story (all 0..1 unless noted). Chapters: 0 hero, 1 the 6 a.m. clock,
// 2 the three harms, 3 the idea, 4 paid twice, 5 the one-line summary, 6 the six steps, 7 tested.
export const invadeAt = (s) => smoothstep(0.35, 1.45, s) * (1 - smoothstep(2.9, 3.8, s));       // sargassum drifting in
export const productsAt = (s) => clamp(1 - smoothstep(0.4, 0.95, s) + smoothstep(3.5, 4.05, s), 0, 1); // products on the stone
export const goldAt = (s) => Math.min(1, 0.55 * bump(s, 3, 0.8) + bump(s, 5, 0.9));           // gold dust and glow
export const dayAt = (s) => smoothstep(0.8, 2.2, s);                                          // dawn to noon
// brightness of the lights: dims for dawn, climbs to noon, then back to the studio look (about 0.6 to 1.2)
export const lightAt = (s) => lerp(1, lerp(0.6, 1.2, dayAt(s)), smoothstep(0.3, 0.9, s) * (1 - smoothstep(2.8, 3.6, s)));

