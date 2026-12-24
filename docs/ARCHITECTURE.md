# Architecture

Plain HTML, CSS and JavaScript. There is no framework and no build step, so the app opens straight from a folder. Scripts load in a fixed order and share one scope.

## Files

| File | Job |
| --- | --- |
| `index.html` | Page shell, icons and script order |
| `css/app.css` | Colours, type, layout and components for light and dark |
| `js/core.js` | Element builder, events, settings, saving, ZIP, image library |
| `js/codecs.js` | Format detection, SVG cleaning, decoding, resizing, encoding |
| `js/metadata.js` | Reading and removing EXIF, XMP and IPTC |
| `js/edits.js` | Draws non-destructive photo edits |
| `js/components.js` | Shared controls, dialogs and comparison view |
| `js/queue.js` | Converter, Compressor, Resizer |
| `js/editor.js`, `js/tools.js` | Photo editor, Background, Colour picker, Metadata |
| `js/utilities.js`, `js/extras.js` | Utilities and Colour lab |
| `js/projects.js` | Browser database, versions, import and export, Library |
| `js/ai.js` | Model loading, workers and the AI screens |
| `js/design.js` | Layer editor, templates, Ecommerce |
| `js/scene.js` | 3D engine: turns scene data into three.js objects |
| `js/webm.js` | Makes WebM video with exact frame timing |
| `js/studio3d.js` | 3D screens, timeline, mockups, render window |
| `js/flow.js` | Workflows |
| `js/app.js` | Navigation, dashboard, batch workspace, settings, keyboard |

## Main ideas

- **One image library.** Every tool reads the same list. Edits are stored as instructions, and the original file is never changed.
- **Screens.** `views[id]` is a function that draws into a container and returns a clean-up function. Leaving 3D releases the graphics memory.
- **Documents are plain data.** A design is a list of layers and a 3D scene is a list of nodes. Undo, versions, autosave and export all store that same data.
- **Project files.** A `.psu.json` file holds the document and its pictures. Files are checked before they are opened, and wrong or damaged ones are refused.
- **Workers.** Codecs and AI run in background workers, so the page stays responsive. AI models load on first use and show progress.
- **Rendering.** `Stage3D.still()` draws the scene at any size and moment. PNG, frames and video all use it. Particles and water depend only on time, so the same moment always gives the same picture.

## Security

- Text is always inserted as text, never as markup.
- SVGs lose scripts, event handlers, embedded HTML and outside links. SVGs that define their own entities are refused.
- File types come from file contents, not names, and claimed image sizes are checked before decoding.

## Adding things

- **A tool:** add `views.mytool = root => { ... }` in a new script and an entry in `NAV_GROUPS` in `js/app.js`.
- **A workflow step:** add an entry to the step list in `js/flow.js`.
- **A template, shape or material:** add an entry to `TEMPLATES` in `js/design.js`, or `GEO` or `MATS` in `js/scene.js`.
