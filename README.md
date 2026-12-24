# PNG Studio Ultra

**Everything You Need to Create, Edit, Enhance, Render and Export.**

An image and 3D studio that runs in your browser: convert, edit, design, cut out and enlarge with AI, build 3D scenes, and process images in batches. There is no server, account or build step, and images stay on your device.

## Install and start

1. Unzip the folder and keep everything together. `index.html` needs `css`, `js` and `vendor` beside it.
2. Double-click `index.html`. It opens in your browser and works offline.
3. Add images, or go to **Projects**, choose **Import** and open a file from `examples`.

**To put it online,** upload the whole folder to a static host such as GitHub Pages. It works from a sub-folder too. The folder is about 130 MB, mostly AI models, and each model loads only when someone uses it. GitHub's website accepts files up to 25 MB each, and every file here is smaller than that.

**What it needs:** an up-to-date desktop browser, WebGL 2 for 3D, and about 1 GB of free memory for the largest AI model.

## Features

### Image Studio

| Tool | What it does |
| --- | --- |
| Converter | Batch conversion with pause, resume, cancel, retry, renaming, print resolution and presets |
| Photo editor | Crop, rotate, straighten, perspective, adjust, filters, tint, vignette, text, watermark, frame, size |
| Compressor, Resizer | Quality or maximum file size, exact sizes, percentages and common platform sizes |
| Background | Remove a plain backdrop without AI, then erase or restore by brush |
| Colour picker, Metadata | Pixel picker and palettes, EXIF viewer and cleaning |
| Utilities | Merge, split, favicons, duplicates, compare, screenshots, print size, transparency check |

### Creative Studio

| Tool | What it does |
| --- | --- |
| Design | Layers with groups, lock, hide, opacity, blend modes, gradients, alignment, guides, grid, snapping, undo and redo |
| Templates | Nine editable layouts, such as catalogue tile, feature graphic, comparison and sale badge, plus your own |
| Ecommerce | Puts many products into one layout, with size, shadow, reflection and labels |
| Colour lab | Colour harmonies, brand palettes and a gradient editor |

### AI Lab

| Tool | Model | Notes |
| --- | --- | --- |
| Background removal | U²-Netp (2.3 MB) or Silueta (44 MB) | Edge detail, soft shadow, and new background options |
| Object selection | MobileSAM (25 MB) | Click to add or take away parts |
| Upscaling | Real-ESRGAN x4v3 (4.9 MB) | 2 or 4 times, with noise control |
| Enhance | Real-ESRGAN x4v3 | Cleans noise and compression marks at the same size |

These are real neural networks running on your own processor. Tools without a model are not called AI.

### 3D Lab

- **Shapes:** 15, including 3D text, bottle, gear, terrain and a custom profile, with twist, taper, bend and roughen. You can also import GLB models.
- **Materials:** 16 presets, including glass, metals, wood, marble and neon, with every value editable.
- **Water and particles:** 5 water types and 10 particle types.
- **Light and look:** 6 lighting set-ups, shadows, reflections, bloom, depth of field, colour grading and vignette.
- **Copies:** thousands of copies of one object, drawn in a single pass.
- **Animation:** a timeline with keyframes for objects, lights and the camera.
- **Product mockups:** your picture on a card, box, bottle or jar, on a choice of stands.
- **Export:** PNG, JPG and WebP up to 4K, transparent if you like, plus GLB, GLTF, PNG frames and WebM video.

### Batch Lab and Projects

- **Workflows:** 12 kinds of step, including AI cut-out and enlarge. Reorder them, save them, and run them on many images or a folder.
- **Batch workspace:** search, sort, filter, reorder and bulk export.
- **Projects:** designs and 3D scenes save themselves in this browser, with version history. Export a project as a `.psu.json` file to back it up or move it. It opens again with every layer and object editable.
- **Library:** saved palettes, gradients, materials, templates and workflows.

## Formats

| Format | Open | Save |
| --- | --- | --- |
| PNG, JPG, WebP, AVIF, TIFF, GIF, BMP | Yes | Yes |
| HEIC, HEIF, SVG | Yes | No |
| GLB models | Yes | Yes, and GLTF |

## Privacy

- Images are processed on your device. There is no upload step, analytics or cloud AI.
- Nothing loads from other companies. Every library, model and font is in `vendor`.
- Projects and settings are stored in this browser. Clearing browser data removes them, so export the ones that matter.
- If you put the app online, your web host can see ordinary page visits, but not your images.

## Shortcuts

| Keys | Action |
| --- | --- |
| Ctrl Z, Ctrl Shift Z | Undo, redo |
| Ctrl S, Ctrl O | Save a version, open files |
| Ctrl D, Delete | Duplicate, remove |
| Ctrl G | Group or ungroup |
| Space | Play or pause in 3D |
| W, E, R, F | Move, rotate, scale, frame in 3D |

Press `?` for the full, searchable list. On a Mac, use Command in place of Ctrl.

## Dependencies

All are bundled, so there is nothing to install.

| Library | Used for | Licence |
| --- | --- | --- |
| three.js 0.170.0 | 3D | MIT |
| onnxruntime-web 1.31.1 | Running AI models | MIT |
| U²-Netp, MobileSAM | AI models | Apache-2.0 |
| Silueta, from rembg | AI model | MIT |
| Real-ESRGAN general x4v3 | AI model | BSD-3-Clause |
| heic-to 1.6.7, with libheif | Opening HEIC | LGPL-3.0 |
| @jsquash/avif 2.1.1, @jsquash/webp 1.5.0 | AVIF and WebP | Apache-2.0 |
| utif2, pako, upng-js, gifenc | TIFF, PNG and GIF | MIT, with Zlib for part of pako |
| Geist, Helvetiker | Fonts | OFL-1.1, MgOpen |

Full texts are in `vendor/LICENSES.txt`. The LGPL has conditions if you distribute the app, so check them before you sell or bundle it. No licence has been chosen for PNG Studio Ultra itself.

## More

- `docs/LIMITATIONS.md`: what it cannot do, and what is not built yet
- `docs/TESTING.md`: what was tested, and browser compatibility
- `docs/ARCHITECTURE.md`: how the code is organised
- `examples/`: four projects to open
- `tests/smoke.py`: a quick automated check
