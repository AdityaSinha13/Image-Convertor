# Known limitations

## Home page

- Browsers without WebGL see a still picture of the crystal instead.
- With reduced motion on, the page stays still: no scroll effects, sideways section or fly-in.
- The crystal lowers its own quality on slow devices. It has not been measured on real graphics cards or phones.
- The share picture needs your full web address before most sites will show it. See the README.
- Addresses contain a `#`, because GitHub Pages cannot serve plain `/app/3d` addresses reliably.
- Most sample pictures come from a generated asset pack. They started at 200 to 300 px wide and were enlarged with PixelVolt, so small lettering in them is not accurate.

## Not built

| Asked for in the brief | Status |
| --- | --- |
| AI background generation | Not included. It needs an image-generation model of several gigabytes or a paid cloud service. Backgrounds can be a colour, a gradient or your own picture. |
| Portrait-specific AI | Not included. The usual face models are hundreds of megabytes. Enhance is a general model and may smooth skin. |
| Saving HEIC or SVG | Not included. Browsers have no HEIC writer, and turning a photo into SVG needs a tracing tool. |
| Keeping animation in GIF, WebP and AVIF | Not included. You get the first frame, and the app says so. |

## AI

- **The Fast cut-out model makes mistakes on dark or busy photos.** In testing it lost part of a dark jacket that the Better model kept.
- Fine hair, glass and smoke are hard for both. Object selection or the brush can help.
- Upscaling invents plausible detail. Do not use it where the real detail matters, such as text on a label or evidence.
- AI runs on the processor, not the graphics card, so large images can take minutes. Several processor threads are used only on a website, from the second visit.
- The app cannot tell how much memory a model really uses. It shows estimates.

## 3D

- It is real-time rendering, not ray tracing. Reflections come from the surroundings and the floor, so objects do not fully reflect each other, and glass is approximate.
- A 2D picture placed in a mockup stays flat or wraps around a simple shape. It does not become a 3D model.
- GLB and GLTF keep shapes, materials, most lights and object movement. Water, particles, bloom and colour grading are left out.
- Video is WebM only, up to 2560 × 1440, without sound.

## Images and projects

- Colour is sRGB. Wide-gamut colours can shift, and there is no CMYK.
- Images over 268 megapixels (64 on touch devices), 32,767 px on a side or 500 MB are refused.
- Projects live in one browser on one device. There is no sync, and the browser sets the storage limit. It may also clear data by itself when the device is short of space, unless it agrees to keep it.
- Backups are made by hand. A browser cannot save one by itself on a schedule.
- A backup is a ZIP of up to 4 GB.
- SVG, HEIC and TIFF files are opened on the page, not in the background, so very large ones can still cause a pause.
- A design exports as a flat picture or a `.pixelvolt.json` project, not as a Photoshop file.
- Marketplace templates are starting points. They do not guarantee that Amazon, Flipkart or any other site will accept an image, so check the current rules.
- Inside Claude, file types it cannot save directly, such as AVIF, BMP and GLB, are saved in a ZIP.
