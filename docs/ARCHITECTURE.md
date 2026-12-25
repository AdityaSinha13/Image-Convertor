# How it is built

The full plan is in the PixelVolt 3.0 migration plan. This describes what exists now.

## The image engine

`packages/image-engine` knows nothing about React. A lint rule stops it from importing the interface.

```
core/       formats, limits, errors, settings, ZIP
codecs/     identifying, opening and writing files, SVG cleaning, print resolution
pixels/     canvas, resizing, adjustments, edits, graphics card
workers/    one file for each kind of worker, and the messages they exchange
pipeline/   scheduler, worker pools, finished results, one image from start to end
```

An image takes the **worker route**: open, edit, resize and save away from the page. Formats a browser cannot write (AVIF, TIFF, GIF, BMP, PNG with fewer colours) go on to a codec worker. SVG, HEIC and TIFF files are opened on the **page route**, because workers cannot open them.

Both routes leave a mark (`performance.mark('pixelvolt:worker')` or `'pixelvolt:page'`). In 2.0 the workers were made from the text of functions. A build tool renames things, the workers failed, and the engine quietly used the slow route. Now the workers are files the build understands, a fallback is reported in the console, and a browser test on the finished build fails if any ordinary image takes the page route.

The scheduler decides how many images run at once from the processor and a memory budget. If memory runs out, it halves the budget and tries that image once more.

## The app

| Part          | Job                                                          |
| ------------- | ------------------------------------------------------------ |
| `app/`        | Routes, the tool list, the shell                             |
| `components/` | Shared controls. `components/ui` follows shadcn/ui, on Radix |
| `features/`   | One folder for each screen                                   |
| `stores/`     | Zustand: settings, open images, lists, messages              |
| `lib/`        | Saving files, the browser database, workspace memory         |

- `app/tools.ts` is the only list of tools. The menu, search, dashboard, home page and routes read it. Removing `milestone` from a tool and adding its route is what makes it appear as finished.
- `stores/queue.ts` is a list of images with options. The Converter uses it now, and the Compressor and Resizer will share it.
- State objects are replaced, never changed. `lib/session.ts` relies on that: comparing objects tells it what to save.
- Screens load when they are first opened. The home page brings no tool, codec or 3D engine with it.
- TanStack Query holds things that have to be waited for. Today that is the comparison window. From milestone 3 it is the server.

## Data in the browser

A Dexie database called `pixelvolt-3` with four tables: `images`, `jobs`, `blobs`, `meta`. Every id is a UUID, so the same ids can be used on the server later. Version 2.0 keeps its work in a database called `pixelvolt`. This version never opens it, and a test checks that.

Only one tab keeps the workspace. A second tab says so.

## Colours

`styles/theme.css` holds the tokens. They use `light-dark()`, which has to reach the browser as written. The build is told which browsers to aim for so that it leaves it alone: its replacement works out each colour once for the whole page and breaks the parts of the home page that are always dark.
