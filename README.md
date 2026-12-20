# TideGold Bioproducts: concept website (React)

An interactive 3D product site for TideGold Bioproducts, a **proposed** Trinidad and Tobago business (COMP 6501 Entrepreneurship, UWI). Use it as an extra visual for the pitch video.

This is the React rebuild of the earlier plain-HTML site in `../tidegold-site`, which is left untouched.

## Open it

You need [Node.js](https://nodejs.org) 20 or newer. Then double-click `start-site.bat`, or run this from this folder:

```
npm install
npm run dev
```

Then open http://localhost:5190. It works offline: Three.js and the fonts are bundled, nothing loads from a CDN.

To make a folder you can upload to any static host, run `npm run build`. The site is written to `dist/`.

## What's inside

Built with Vite, React 19, Three.js and React Three Fiber (with drei and postprocessing), plus Lenis for smooth scrolling and GSAP (ScrollTrigger and SplitText) for the scroll sequences.

- `src/sections/`: the page content. `StoryStage.jsx` is the story: the hero, the problem, the paid-twice model, the six steps and the tested-and-traceable close, played on one pinned 3D screen (see "The story stage" below). `Products.jsx` holds the product viewer, the Liquid and Soil comparison and the mock QR batch card. `Closing.jsx` holds the customers-and-numbers grid, the stacked risks, the background notes, the close and the sources.
- `src/components/`: shared pieces. `Waves.jsx` draws the wave edge between sections and the animated tide band (with sargassum under the hero, clear water at the close). `Icon.jsx` holds the line icons. `Reveal.jsx` and `CountUp.jsx` handle scroll-in motion, `Heading.jsx` reveals headings line by line, `Loader.jsx` is the opening curtain and `Marquee.jsx` is the band of drifting words.
- `src/lib/motion.js`: GSAP set-up and `STAGE_MQ`, the screen-size rule for the story stage.
- `src/lib/mode.js`: chooses the full or the static version of the page (see "Static version" below).
- `src/lib/heroScroll.js`: the scroll position shared between the page and the 3D scene, and the curves that say how the scene changes along the story.
- `src/three/`: the 3D.
  - `geometry.js`: the sandstone slab, modelled in code, plus code-built versions of the bottle, soil bag and sargassum sprig, used only if the generated models below fail to load.
  - `models.js`: loads the AI-generated bottle, soil bag and sprig from `public/models/` and paints the site's own bag artwork onto the generated bag shape.
  - `Products.jsx` and `Stage.jsx`: materials, studio lighting, reflective water and gold dust.
  - `HeroScene.jsx`: one camera pose per story chapter, the sargassum that drifts in and out, the dawn-to-noon lighting, drag to turn, and the quality levels.
  - `ProductViewer.jsx`: the single-product viewer in the Products section.
- `src/lib/textures.js`: the bottle label, the bag artwork and the backdrop, drawn on canvas in the browser. Change label wording here.
- `public/textures/`: the sandstone, crumpled-paper and water-ripple textures as image files (see "Baked textures" below).
- `src/styles.css`: layout and brand palette. Colours were sampled from `TideGold.png`: backdrop teal `#002a2c`, bottle teal `#034c48`, label gold `#fcd678` to `#b26604`, kraft `#dba46f` and sandstone `#e7ba90`.
- `public/models/`: the web-ready bag and sprig models (see the next section).
- `public/assets/`: web-sized copies of `TideGold.png`, shown while the 3D loads and as the fallback if WebGL is unavailable.

## AI-generated models

The bottle, the soil bag and the sargassum sprig are AI-generated 3D models, made from cut-outs of `TideGold.png` with free image-to-3D demos on Hugging Face (Hunyuan3D-2.1 for the bottle and bag shapes, TRELLIS.2 for the sprig). The stone is modelled in code. If a model file fails to load, the code-built version of that object is shown instead.

- `model-inputs/`: the cut-out images that were fed to the generators.
- `model-inputs/generated/`: the raw models as downloaded (4 to 12 MB each, not shipped with the site).
- `scripts/prepare-models.mjs`: turns the raw models into small files in `public/models/`. Run it with `npm run models` after replacing a raw model.
  - Bottle: the floor plate the generator adds is cut off, the bottle is sized so the site's own label wraps it, and the cap is coloured a shade darker. The script prints the bottle's measurements; if the shoulder height changes, adjust `GEN_BOTTLE.labelY` in `src/lib/dims.js`.
  - Bag: only the shape is kept. The site paints its own TIDEGOLD SOIL artwork (from `src/lib/textures.js`) onto it. A second, heavily crumpled bag from TRELLIS.2 is also kept; set `BAG_SOURCE` to `'trellis'` in the script to use it.
  - Sprig: shape and colour are kept; the patch of stone that came attached is cut away and the sprig is laid flat.
- `model-check.html`: a development-only page that shows a model from six angles, for example http://localhost:5190/model-check.html?m=bag.

The free demos share a daily quota per internet address. Shape-only generation uses far less of it than textured generation.

## Section imagery

The product and seaweed pictures in the "Paid twice" cards are cut-outs from `TideGold.png` (`model-inputs/products-cutout.png` and `sprig-cutout.png`). `npm run textures` writes their web copies to `public/assets/`. The bar under the start-up funding figure is drawn to scale from the two amounts in its label.

## Baked textures

The sandstone, the paper crumple and the water ripples used to be computed in the browser at start-up, which froze the page for over two seconds. They are now image files in `public/textures/`, made by `scripts/bake-textures.mjs`. To change the look of the stone, edit `stoneSurface` or the colours in that script and run `npm run textures`. The same script writes the WebP copy of the hero photo.

## How the 3D holds its frame rate

The hero starts at medium quality and, once loading has settled, measures the frame rate. It steps up to high (ambient occlusion, sharper reflections) on a fast graphics card, or down to low (no mirrored water, lower resolution) on a slow one. Phones and graphics built into the processor never go above medium. Each level has a pixel budget, so a small phone screen is drawn sharp for the same cost as a softer picture on a large monitor. Add `?quality=high`, `?quality=medium` or `?quality=low` to the address to force a level. Both 3D scenes pause when scrolled off screen. The product viewer is built in a quiet moment after the hero has loaded, so scrolling down to it does not stall.

Measured on a laptop with integrated AMD graphics (December 2026), before and after the speed pass:

| | Before | After |
|---|---|---|
| First visit, download | 8.2 MB | 4.1 MB |
| First visit, 3D ready (simulated Fast 4G) | 10.0 s | 5.4 s |
| Frames a second, 2 to 4 seconds after the curtain lifts | 20 to 29 | 29 to 54 |

What was tried, so it is not repeated:

- Kept: lighter models and textures, a smaller studio HDR downloaded alongside the models, a light sprig (`sprig-far.glb`) for the drifting mats, stone textures only downloaded if the rock fails, starting at medium.
- Not kept, no measurable gain: freezing the shadows, 2x instead of 4x edge smoothing at medium.
- Not kept, did not help: a higher frame rate needed before stepping up (integrated graphics still bounced to high and back).
- Most of the cost per frame at high is ambient occlusion (about 10 ms), then edge smoothing (about 6 ms). Triangle count hardly matters.

The hero records timing marks (`tg:fonts-ready`, `tg:canvas-created`, `tg:frame-1`, `tg:hero-ready`) that show up in the browser's Performance panel.

## Accuracy

Content follows the group's BMC report draft, the v2 deck and the v3 video script. Every figure is labelled as a draft estimate. The products are shown as concept mockups, not as certified, organic or proven products. The page notes that they are not for root vegetables until trials show they are safe. The QR card and the QR on the bottle's back label are mock-ups with example values, not real codes or test data. If the report changes, update the text in `src/sections/` to match.

## The story stage

On screens at least 961 px wide and 600 px tall, the story is one pinned screen. Scrolling moves through eight chapters, and the 3D scene changes with them: the products sink away, sargassum drifts in while a clock runs from 6:00 to noon, the camera closes in on one sprig, the products rise back for "paid twice", and the camera ends on the back of the bottle. The page's main message is the fifth chapter: "One resource. Paid twice."

- The chapters and how much scrolling each gets are listed in `CHAPTERS` at the top of `src/sections/StoryStage.jsx`. The camera poses in `src/three/HeroScene.jsx` (`POSES`) are in the same order. If the spans change, update the stage height in `src/styles.css` (`.tg-stage-on .stage`).
- On phones, short windows and with *reduce motion*, the same chapters are ordinary blocks down the page under a one-screen hero.

The opening curtain waits for the 3D hero (at most 8 seconds), then lifts.

## Static version

The static version has the same content with no 3D, no opening curtain and no scroll effects; the product photo stands in for the 3D. It is used when:

- the visitor switches **Motion** off in the header (remembered on that device), or the address ends in `?static=1` (`?static=0` forces the full version);
- the device has no graphics card the browser can use, or the browser asks to save data;
- the 3D cannot hold about 25 frames a second at its lowest quality. The page then reloads as static and says so, with a button to turn motion back on.

## Motion

With *reduce motion* switched on in the operating system, the opening curtain, the story stage, heading reveals, smooth scrolling, idle camera movement, water, dust and count-ups switch off, and the 3D jumps between stages instead of animating.

## Working on this repo

Everything the site needs is in the repo. After cloning:

```
npm install
npm run dev
```

The 3D models (`public/models/*.glb`) and baked textures (`public/textures/*.webp`) are committed, so
nobody has to generate anything to run, build or deploy the site.

Two scripts rebuild those files from their sources, and only matter if you want to change them:

- `npm run textures` rebuilds `public/textures` and `public/assets` from the cut-outs in `model-inputs/`
  (committed). This includes `bag-photo.webp` and `bottle-photo.webp`, the bag front and bottle label
  taken from the product photo and painted onto the 3D shapes.
- `npm run models` rebuilds `public/models` from the raw generator downloads in
  `model-inputs/generated/*.glb` (committed, about 46 MB).
