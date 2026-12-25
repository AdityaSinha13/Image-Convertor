# How the engine works

| File in `js/engine` | Job |
| --- | --- |
| `scheduler.js` | One queue for all heavy work |
| `memory.js` | How many jobs may run at once |
| `image-worker.js` | Workers that open, edit, resize and save images |
| `processor.js` | Chooses the fastest route for each image and keeps recent results |
| `gpu.js` | Colour adjustments on the graphics card |

## The queue

Each image is a task: waiting, running, paused, completed, failed or cancelled. Tasks can be paused, cancelled, retried and moved to the front. A paused list lets the images in progress finish.

**How many at once.** Up to one for each processor core, with one core left free above four, and eight at most. Large images count by their pixels, so two huge photos take turns where twenty small ones would not. If a worker runs out of memory, the image is tried once more and the limit is halved for the rest of the visit. You can set the number in **Performance**.

## Image workers

They run the same drawing code as the page, copied from the same functions, so results match. The tests compare them pixel by pixel. Files are handed over, not copied, and a cancelled job stops its worker at once.

The page does the work itself for SVG, HEIC and TIFF files, because workers cannot open them, and in browsers without worker canvases. Text and logos are drawn on the page, where the fonts are, then laid over the picture in the worker.

AVIF, TIFF, GIF and small-palette PNG go on to separate codec workers, several at a time.

**Target file size.** The search aims between known sizes instead of always trying the middle. It ends at the same quality as before.

## Graphics card

- **Colour adjustments** can use WebGPU: exposure, contrast, colour and vignette, on images over 2 megapixels. A short test on your device compares it with the processor, copying included, and the faster one is used. Results differ by at most 1 level in 255. If WebGPU is missing or fails, the processor takes over.
- **Resizing and drawing** use the browser's own canvas. The browser decides whether that runs on the graphics card.
- **AI does not use the graphics card.** It would need a second engine of about 28 MB, and there was no graphics card to test it on.

## AI

- Each model loads once, stays for three minutes after its last use, then frees its memory.
- On a website, the offline helper isolates the page, which lets one model use up to four processor threads. That starts from the second visit. Opened from a folder, a model uses one thread.
- With one thread, two photos can be cut out side by side in a batch.
- Load and run times shown in the app are measured. Memory figures are estimates.

## 3D

- Equal shapes and textures are shared, and freed with the last object that uses them.
- The view draws only when something changes. Turning the camera reuses the shadows.
- Quality can be Low, Medium, High, Ultra or Automatic. It changes sharpness, shadow size, smoothing, effects, particle count and reflections. Automatic steps down only while movement is slow, and returns to High at rest.
- Saved pictures and video always use at least High.

There are no simplified versions of shapes for distant objects. Scenes here are small and seen up close, so they would save little.

## Offline

`sw.js` works on a website, not from a folder. It fetches app files from the network first, so updates show at once, and falls back to its copy without a connection. Large libraries come from the copy first. When you publish a new version, change `VERSION` in `sw.js`.
