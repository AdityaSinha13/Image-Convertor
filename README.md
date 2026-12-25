# PixelVolt

**Create beyond pixels.**

A creative studio that runs in your browser: convert, edit, design, cut out and enlarge with AI, build 3D scenes, and process images in batches. The home page and the app are one site with one codebase. There is no server, account or build step, and images stay on your device.

This is version 2.0. PixelVolt was called PNG Studio Ultra. Projects and settings saved with that version, or with PixelVolt 1.0, carry over when PixelVolt runs at the same address, and old `.psu.json` files still open.

## Install and start

1. Unzip the folder and keep everything together. `index.html` needs the `brand`, `css`, `img`, `js` and `vendor` folders beside it.
2. Double-click `index.html`. The home page opens in your browser and works offline.
3. Choose **Launch PixelVolt**, then add images. To see a finished project, go to **Projects**, choose **Import** and open a file from `examples`.

**To put it online,** upload the contents of the folder to a static host such as GitHub Pages. It works from a sub-folder too. Upload `sw.js` as well: it keeps the app working offline and lets AI models use several processor cores. The folder is about 130 MB, mostly AI models, so use GitHub Desktop rather than GitHub's upload page. Visitors to the home page download only a small part of it: about 160 KB of code plus pictures at first, then the app in the background.

**When you publish a change,** raise the `VERSION` at the top of `sw.js`, so that visitors get the new files.

**After it is online,** add your address to the share preview, because most sites need a full link there. In `index.html`, change `content="brand/social.png"` to `content="https://your-address/brand/social.png"`. Search engines can also use a `sitemap.xml`, which needs the same address.

**What it needs:** an up-to-date desktop browser, WebGL 2 for 3D, and about 1 GB of free memory for the largest AI model.

## Addresses

| Address | Opens |
| --- | --- |
| `#/` | Home page |
| `#/app` | Dashboard |
| `#/app/image-studio` | Image Studio |
| `#/app/creative` | Creative Studio |
| `#/app/ai` | AI Lab |
| `#/app/3d` | 3D Studio |
| `#/app/automation` | Automation Lab |
| `#/app/projects` | Projects and assets |
| `#/app/projects/storage` | Backups and space used |
| `#/app/performance` | Speed settings and running tasks |

The `#` lets refresh and direct links work on any static host, and when the file is opened from a folder. Each tool also has its own address, such as `#/app/image-studio/compress`. The logo in the sidebar goes back to the home page.

## Features

### Home page

- A live glass crystal that splits into six shards, one for each workspace
- Eight live tools that run the app's own engine on a sample or on your picture
- Search with **Ctrl K**, a filter for all 25 tools, and light and dark themes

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

### 3D Studio

- **Shapes:** 15, including 3D text, bottle, gear, terrain and a custom profile, with twist, taper, bend and roughen. You can also import GLB models.
- **Materials:** 16 presets, including glass, metals, wood, marble and neon, with every value editable.
- **Water and particles:** 5 water types and 10 particle types.
- **Light and look:** 7 lighting set-ups, shadows, reflections, bloom, depth of field, colour grading and vignette.
- **Copies:** thousands of copies of one object, drawn in a single pass.
- **Animation:** a timeline with keyframes for objects, lights and the camera.
- **Product mockups:** your picture on a card, box, bottle or jar, on a choice of stands.
- **Export:** PNG, JPG and WebP up to 4K, transparent if you like, plus GLB, GLTF, PNG frames and WebM video.

### Automation Lab, Projects and Assets

- **Workflows:** 12 kinds of step, including AI cut-out and enlarge. Reorder them, save them, and run them on many images or a folder.
- **Batch workspace:** search, sort, filter, reorder and bulk export.
- **Projects:** designs and 3D scenes save themselves in this browser, with version history. Deleted projects wait in Recently deleted. Export a project as a `.pixelvolt.json` file to back it up or move it. It opens again with every layer and object editable.
- **Assets:** keep logos, photos and 3D models, with folders, tags, favourites, search and a duplicate finder.
- **Library:** saved palettes, gradients, materials, templates and workflows.
- **Storage:** back up everything or a selection to one ZIP, restore it, see what uses space, and free some.

### Performance

- Images are opened, edited and saved in the background, several at a time. Batches run two to three times faster than in version 1.0 on a two-core machine (`docs/BENCHMARKS.md`).
- Close the browser in the middle of a batch and the finished files are still there next time. The rest can be finished with one click.
- The **Performance** screen shows what is running, how long each kind of work really took on your device, and settings for speed, memory and 3D quality.

## Formats

| Format | Open | Save |
| --- | --- | --- |
| PNG, JPG, WebP, AVIF, TIFF, GIF, BMP | Yes | Yes |
| HEIC, HEIF, SVG | Yes | No |
| GLB models | Yes | Yes, and GLTF |

## Privacy

- Images are processed on your device. There is no upload step, analytics or cloud AI.
- Nothing loads from other companies. Every library, model and font is in `vendor`.
- Projects, assets, settings and the images open in your workspace are stored in this browser. On a shared computer, turn off **Bring back open images next time** in Storage, or use a private window.
- Clearing browser data removes all of it, so make a backup in **Storage** now and then.
- If you put the app online, your web host can see ordinary page visits, but not your images.

## Shortcuts

| Keys | Action |
| --- | --- |
| Ctrl K | Search tools, projects, templates and settings |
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
| GSAP 3.15.1 | Home page motion | Standard no-charge licence |
| Dexie 4.4.7 | Browser database | Apache-2.0 |
| Lucide 1.96.0 | Icons | ISC |
| Archivo, Geist, Helvetiker | Fonts | OFL-1.1, OFL-1.1, MgOpen |

Full texts are in `vendor/LICENSES.txt`. The LGPL and GSAP licences have conditions, so read them before you sell or bundle the app. No licence has been chosen for PixelVolt itself.

## More

- `docs/LIMITATIONS.md`: what it cannot do, and what is not built yet
- `docs/TESTING.md`: what was tested, and browser compatibility
- `docs/BENCHMARKS.md`: speed and memory, before and after
- `docs/DATABASE.md`: what is stored, backups and recovery
- `docs/PERFORMANCE.md`: how the engine works
- `docs/ARCHITECTURE.md`: how the code is organised
- `docs/AUDIT.md`: what was found in version 1.0
- `CHANGELOG.md`: what changed
- `examples/`: four projects to open
- `tests/smoke.py`, `tests/full.py`: automated checks
