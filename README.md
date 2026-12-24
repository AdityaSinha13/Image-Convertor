# PNG Studio Pro

An image toolkit that runs entirely in your browser: convert, edit, compress, resize, remove plain backgrounds, read colours, clean metadata and more. No server, no account, no build step.

## Start

1. Keep all the files together. `index.html` needs the `css`, `js` and `vendor` folders beside it.
2. Open `index.html` in an up-to-date browser.
3. Drop in images, paste them, or choose files or a folder.

To put it online, upload the whole folder to any static host, such as GitHub Pages. It works from a sub-folder too.

## Tools

| Tool | What it does |
| --- | --- |
| Dashboard | Drop area, presets, recent images and suggestions |
| Converter | Batch conversion with pause, resume, cancel, retry, renaming and presets |
| Editor | Crop, rotate, flip, straighten, adjust, filters, text, watermark, frame and resize, with undo and redo |
| Compressor | Quality slider, maximum file size, savings and a before and after view |
| Resizer | Longest side, exact size, percentage and common platform sizes, for many images at once |
| Background | Remove a plain background, erase and restore by brush, new colour, trim and centre |
| Colours | Pixel picker with HEX, RGB and HSL, and a palette of 3 to 12 colours |
| Metadata | True format, dimensions, print size, EXIF and location, and lossless cleaning |
| Utilities | Merge, split, favicon set, duplicate finder and image comparison |
| Workspace | Grid and list views, search, sort, filter, select, reorder, bulk export and large preview |
| Settings | Theme, accent colour, export defaults, naming, presets, shortcuts and privacy |

Every image you add goes into one workspace, so you can move between tools without adding it again. Edits are kept as instructions. The original file is never changed, and other tools use the edited version.

## Formats

| Format | Open | Save | Notes |
| --- | --- | --- | --- |
| PNG | Yes | Yes | Lossless. The Compressor can reduce colours, which is lossy. |
| JPG | Yes | Yes | Lossy, no transparency |
| WebP | Yes | Yes | Saved as lossy, keeps transparency |
| AVIF | Yes | Yes | Lossy, keeps transparency, slowest to make |
| TIFF | Yes | Yes | Lossless and uncompressed, tagged 300 dpi. First page only when opening. |
| GIF | Yes | Yes | Still image, 256 colours, no soft transparency |
| BMP | Yes | Yes | Lossless, no transparency |
| HEIC, HEIF | Yes | No | Browsers have no HEIC writer |
| SVG | Yes | No | Drawn as pixels at the size set in Settings |

If a file is already in the format you ask for and nothing else changes, the original is passed through untouched.

## Privacy

- Images are processed on your device. The app has no upload step, analytics or AI service.
- Nothing loads from other companies. The codecs and the font are in `vendor`.
- Settings and presets are saved in this browser. Images are not saved, so reloading the page clears them.
- Converted and edited files leave out camera data such as location. A file passed through untouched keeps its data. Use Metadata to clean it.

If you put the app online, your web host can see ordinary page visits, but never the images.

## Limits

- **No AI background removal.** The Background tool finds plain colours from the edges inward and lets you fix the result by brush. It suits product shots on a plain backdrop, not hair or busy scenes. AI removal would need a large model download or an outside service.
- **Pale subjects on pale backgrounds** may be partly removed. Lower the tolerance, or use Restore.
- **Animation is not kept.** Animated GIF, WebP, AVIF and PNG files give a still first frame, and the app says so.
- **Colour is sRGB.** Wide-gamut colours can shift slightly, and there is no CMYK for print.
- **Very large images** are refused: over 268 megapixels on computers, 64 on touch devices, 32,767 px on a side or 500 MB. Memory can run out sooner on some devices.
- **A maximum file size is a target.** If it cannot be reached, you get the smallest version made and a note.
- **SVGs** lose scripts, embedded HTML and outside links. SVGs that define their own entities are refused.
- **Metadata cleaning** without re-encoding works for JPG, PNG and WebP. Convert other formats instead.
- **Platform sizes and presets are starting points.** They are not official requirements, so check the current rules.
- **Inside Claude,** AVIF and BMP files are saved in a ZIP, because Claude cannot save those types directly.

## Shortcuts

`1` to `9` and `0` switch tools, `,` opens Settings, `A` adds images, `T` changes theme, `?` lists them all. Single-key shortcuts can be turned off in Settings.

## Browser support

Tested in Chromium only. See `TESTING.md`. Safari and Firefox should work, but have not been tested. Safari cannot write WebP by itself, so the app has its own WebP encoder for that case.

## Project layout

```
index.html           Page shell and icons
css/app.css          Design tokens and styles
js/core.js           Helpers, settings, saving, ZIP, image library
js/codecs.js         Format detection, SVG cleaning, decoding, resizing, encoding
js/metadata.js       Reading and removing EXIF, XMP, IPTC and text
js/edits.js          Draws non-destructive edits
js/components.js     Shared controls, dialogs, comparison, suggestions
js/queue.js          Converter, Compressor and Resizer
js/editor.js         Editor
js/tools.js          Background, Colours and Metadata
js/utilities.js      Merge, Split, Favicons, Duplicates, Compare
js/app.js            Dashboard, Workspace, Settings, navigation, keyboard
vendor/              Codecs, font and their licences
```

Codecs load only when a format needs them. Most run in background workers, so the page stays responsive.

## Licences

`vendor/LICENSES.txt` lists the third-party code. HEIC support uses heic-to and libheif under the LGPL, which has conditions if you distribute the app. No licence has been chosen for PNG Studio Pro itself.
