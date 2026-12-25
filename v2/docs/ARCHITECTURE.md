# Architecture

Plain HTML, CSS and JavaScript. There is no framework and no build step, so the app opens straight from a folder. Scripts load in a fixed order and share one scope. One `index.html` holds both the home page and the app, and a class on the page decides which one shows.

## Files

| File | Job |
| --- | --- |
| `index.html` | Page shell, icons and script order |
| `css/app.css` | Design tokens (colour, type, corners, depth, timing), layout and components for light and dark |
| `css/site.css` | Home page. Every rule is fenced with `:where(#home)`, so it cannot change the app |
| `js/boot.js` | Addresses, loading each part when it is needed, theme buttons |
| `js/crystal.js` | The crystal: a small WebGL scene without three.js |
| `js/site.js` | Home page motion, the six shards, the way into the app |
| `js/demos.js`, `js/samples.js` | Live tools on the home page and their sample pictures |
| `js/palette.js` | Search (Ctrl K) |
| `js/core.js` | Element builder, events, settings, saving, ZIP, image library |
| `js/codecs.js` | Format detection, SVG cleaning, decoding, resizing, encoding |
| `js/metadata.js` | Reading and removing EXIF, XMP and IPTC |
| `js/edits.js` | Draws non-destructive photo edits |
| `js/components.js` | Shared controls, dialogs and comparison view |
| `js/queue.js` | Converter, Compressor, Resizer |
| `js/editor.js`, `js/tools.js` | Photo editor, Background, Colour picker, Metadata |
| `js/utilities.js`, `js/extras.js` | Utilities and Colour lab |
| `js/projects.js` | Project screens, autosave, import and export, Library |
| `js/database/` | Storage. See `DATABASE.md` |
| `js/engine/` | Task queue and image workers. See `PERFORMANCE.md` |
| `js/storage.js` | Assets, Storage and Performance screens |
| `js/start.js` | Opens storage and brings back the workspace, in the right order |
| `sw.js` | Offline copy, on websites only |
| `js/ai.js` | Model loading, workers and the AI screens |
| `js/design.js` | Layer editor, templates, Ecommerce |
| `js/scene.js` | 3D engine: turns scene data into three.js objects |
| `js/webm.js` | Makes WebM video with exact frame timing |
| `js/studio3d.js` | 3D screens, timeline, mockups, render window |
| `js/flow.js` | Workflows |
| `js/app.js` | Navigation, dashboard, batch workspace, settings, keyboard |

## What loads, and when

1. `core.js` and `boot.js`, always.
2. For the home page: GSAP, `crystal.js` and `site.js`. Once the page is quiet, the app's own scripts follow in the background, unless the visitor has data saving on.
3. three.js loads when a 3D view opens. The AI engine and each model load when someone presses the button that needs them.

## Main ideas

- **One image library.** Every tool reads the same list. Edits are stored as instructions, and the original file is never changed.
- **Screens.** `views[id]` is a function that draws into a container and returns a clean-up function. Leaving 3D releases the graphics memory. Going back to the home page closes the open tool but keeps its work.
- **Documents are plain data.** A design is a list of layers and a 3D scene is a list of nodes. Undo, versions, autosave and export all store that same data.
- **Project files.** A `.pixelvolt.json` file holds the document and its pictures. Files are checked before they are opened, and wrong or damaged ones are refused. Files from PNG Studio Ultra are accepted.
- **Browser storage.** The database is called `pixelvolt`. Work from the older one, `png-studio-ultra`, is copied over on first start.
- **Workers.** Images, codecs and AI run in background workers, so the page stays responsive. All of them go through one `Scheduler`. AI models load on first use and show progress.
- **Rendering.** `Stage3D.still()` draws the scene at any size and moment. PNG, frames and video all use it. Particles and water depend only on time, so the same moment always gives the same picture.

## Security

- Text is always inserted as text, never as markup.
- SVGs lose scripts, event handlers, embedded HTML and outside links. SVGs that define their own entities are refused.
- File types come from file contents, not names, and claimed image sizes are checked before decoding.

## Adding things

- **A tool:** add `views.mytool = root => { ... }` in a new script, list the script in `FILES` and an address in `PATHS` in `js/boot.js`, and add an entry to `NAV_GROUPS` in `js/app.js`.
- **A workflow step:** add an entry to the step list in `js/flow.js`.
- **A template, shape or material:** add an entry to `TEMPLATES` in `js/design.js`, or `GEO` or `MATS` in `js/scene.js`.
