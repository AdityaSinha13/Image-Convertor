# Testing report

25 December 2026. Checks were run by script in headless Chromium against the finished PixelVolt files, including a full repeat of the checks made for version 1.0, and saved files were opened and measured outside it. **Passed** means it ran and the result was checked. **To do** means it has not been tested.

To repeat the short version, run `tests/smoke.py` (16 checks). For storage, the engine, AI, 3D and offline use, run `tests/full.py` (74 checks). Together they cover the main paths, not everything below.

Speed is in `BENCHMARKS.md`.

## Browser compatibility

| Browser | Status | Notes |
| --- | --- | --- |
| Chromium (Chrome, Edge) on desktop | Passed in Chromium | 3D ran on a software renderer, not a real graphics card |
| Chrome with a real graphics card | To do | Speed was not measured |
| Firefox | To do | It could not be installed in the test environment |
| Safari | To do | Needs a Mac or iPhone |
| Phones | To do on real devices | Layout was checked at phone widths in Chromium |

WebM video needs WebCodecs. If the browser lacks it, the video button is hidden and PNG frames still work.

## Home page and app shell

| Check | Status |
| --- | --- |
| Every link on the home page leads somewhere, and all menu links scroll to the right place | Passed |
| Launch, back, forward, refresh and direct links for every workspace address | Passed |
| Older addresses such as `#edit` | Passed |
| All eight live tools, including both AI models | Passed |
| Example projects open from the home page | Passed |
| Search: “compress image”, “remove background”, “create 3D text”, “open projects” | Passed |
| Light and dark themes | Passed |
| Home page at 320, 390, 768, 1024, 1440 and 1920 px, with no sideways overflow | Passed |
| Reduced motion, and a browser without WebGL | Passed |
| Projects, presets and settings from PNG Studio Ultra carry over, and its project files open | Passed |
| Automatic accessibility scan (axe, WCAG 2 A and AA) of the home page and the app screens, in both themes, and of six screens at phone width | Passed after two fixes: a contrast problem, and a phone button without a name. The scan cannot judge text over the live crystal. |
| Memory after 12 visits to 3D: page elements and listeners stay level | Passed |
| Home page weight before pictures: 368 KB, or about 162 KB compressed | Measured |
| Animation speed on real laptops and phones | To do |

## Image Studio

| Check | Status |
| --- | --- |
| Open JPG, PNG, WebP, AVIF, HEIC, TIFF, GIF, BMP, SVG | Passed |
| Save PNG, JPG, WebP, AVIF, TIFF, GIF, BMP, with size and colours checked | Passed |
| Damaged files, wrong file types, oversized images and unsafe SVGs handled safely | Passed |
| 150 files at once, and a 40-megapixel photo | Passed |
| Pause, resume, cancel, rename, presets, ZIP | Passed |
| Crop, rotation, perspective, text, frame, undo and redo | Passed |
| Plain background removal, palette, metadata cleaning | Passed |
| All utilities, including print size and transparency | Passed |
| Retry after a failure, automatic download, animated AVIF and PNG notes | To do |

## Creative Studio and projects

| Check | Status |
| --- | --- |
| Drag, resize, align, duplicate, group, lock, hide, delete, undo, redo | Passed |
| Blend modes, gradients and opacity, compared with expected colours | Passed |
| Templates stay editable, and your own templates are saved | Passed |
| Product batch: size and position of the product measured | Passed |
| Save, version history, export, import and reopen as editable | Passed |
| Wrong project file refused | Passed |
| The four example projects open in a clean browser | Passed |
| Browser storage running out | Passed, on a small disk filled for real |

## AI Lab

| Check | Status |
| --- | --- |
| Background removal, Fast model | Passed, with a fault: it lost part of a dark jacket |
| Background removal, Better model, same photo | Passed, jacket kept |
| Object selection by click | Passed |
| Upscale 2 times, and enhance at the same size | Passed |
| Accuracy across many photos | To do |

## 3D Lab

| Check | Status |
| --- | --- |
| Add, size, move, duplicate, group, undo, drag handles, click to select | Passed |
| Materials, lighting set-ups, instancing | Passed |
| Shadows, bloom, depth of field, grading, vignette change the picture as expected | Passed |
| Glow around very bright highlights is round. It was square in PNG Studio Ultra. | Passed, checked by eye |
| Water and particles move, and repeat exactly for the same moment | Passed |
| Keyframes and playback | Passed |
| 1080p and 4K PNG, and transparent render | Passed |
| GLB and GLTF export, GLB import, damaged model refused | Passed |
| PNG frames, and WebM at exactly 30 frames a second | Passed |
| Recovery after the graphics card resets, and memory release on leaving | Passed |
| Product mockups | Passed, checked by eye |
| JPG and WebP renders | Passed |
| Exported GLB opened in Blender or another 3D app | To do |

## Workflows and layout

| Check | Status |
| --- | --- |
| Reorder steps, run on several images, AI step, saved workflow | Passed |
| Run on a folder | To do |
| No requests to outside addresses | Passed |
| Every app screen at 320, 390, 740 and 1024 px | Passed, no page errors or cut-off controls |
| Inside Claude's viewer: images, AI cut-out, project import | Passed |
| Inside Claude's viewer: 3D and the live crystal | To do, 3D was switched off in the test viewer |
| Screen readers | To do |

## Storage

| Check | Status |
| --- | --- |
| Create, save, reopen, rename, duplicate, delete, restore | Passed |
| Versions, and equal files stored once | Passed |
| Workspace, lists and finished files return after closing the browser, even in the middle of a batch | Passed |
| Projects move over from the older database: unreadable rows, an interruption, running twice | Passed |
| A database upgrade that fails half way changes nothing | Passed |
| Backup, and restore in another browser, compared row by row | Passed |
| Damaged, cut-off and unrelated backup files | Passed |
| Storage switched off in the browser: the app works and says so | Passed |
| Two tabs open at once | Passed |
| A backup of several gigabytes | To do |
| Rescue of a damaged database | To do. The code runs, but no truly damaged database was available to try it on. |

## Engine

| Check | Status |
| --- | --- |
| Workers and the page give the same pixels, for 10 kinds of edit and 10 workflow steps | Passed |
| All seven formats written by the new route | Passed |
| Parallel work within the limit, large images taking turns | Passed |
| Progress, pause, resume, cancel, retry, reorder, priority | Passed |
| A worker that crashes, or runs out of memory | Passed, with the failure simulated |
| A browser without worker canvases | Passed, simulated |
| WebGPU colours match the processor's | Passed on a software version of WebGPU |
| WebGPU on a real graphics card | To do |
| AI with several threads, and a missing model file | Passed |
| 3D quality levels, shared shapes, and saved pictures identical to version 1.0 | Passed |
| The app opens and converts without a connection | Passed |
