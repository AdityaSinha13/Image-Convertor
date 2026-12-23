# PNG Studio

**Every image. One PNG.**

PNG Studio converts images to PNG in your browser. It is a single HTML file with no server, no account and no build step.

## Quick start

1. Open `png-studio.html` in a modern browser.
2. Drop in images, paste them, or click **Choose Images** or **Choose folder**.
3. Conversion starts by itself. Download PNGs one by one, or use **Download All as ZIP**.

To put it online, upload the file to any static host. Rename it to `index.html` if you want it to open at the root address.

## Features

- Batch conversion with a status for every file: waiting, converting, converted or failed
- Drag and drop, file browsing, clipboard paste and folder selection (where the browser supports it)
- Format detection from the file's contents, so a JPG renamed to `.png` is still converted
- Duplicate name protection: `photo.png`, `photo (2).png`
- Summary of original size, PNG size and the difference
- Retry for failed files, and Undo after removing or clearing
- Light and dark themes, following the system until you choose one
- Keyboard-friendly controls and layouts for desktop, tablet and phone

## Supported formats

| Format | What happens |
| --- | --- |
| JPG, JPEG, BMP | Converted at full size. Camera rotation is applied. |
| PNG | Kept exactly as it is. |
| WebP, AVIF | Transparency kept. First frame only if animated. |
| HEIC, HEIF | Uses a downloaded decoder unless the browser can open them itself. |
| TIFF | First page only. Uses a downloaded decoder. |
| GIF | First frame only. Transparency kept. |
| SVG | Drawn at 2000 px on the longest side. Change to 1000 or 4000 px in Settings. |

When a GIF, WebP, AVIF or TIFF has more frames or pages, its row says what was left out.

## Privacy

Images are converted on your device. The page has no upload step and never sends your images or their names anywhere.

The page does load some things from outside services:

| What | From | When |
| --- | --- | --- |
| Geist font | Google Fonts | When the page opens |
| HEIC decoder (`heic-to` 1.6.7) | jsDelivr, with unpkg as backup | When a HEIC file needs it |
| TIFF decoder (`utif2` 4.1.0, `pako` 1.0.11) | jsDelivr, with unpkg as backup | When the first TIFF is added |

These services see a normal web request, including your IP address, but not your files.

Converted PNGs leave out camera data such as location. Files that were already PNG keep whatever they had.

Your theme and SVG size are saved in the browser's local storage. Images are not saved, so reloading the page clears the list.

## Limits

- PNG is lossless, so photos usually get larger. Converting does not improve quality.
- PNG output is a still image. Animation is not converted.
- Images over 32,767 px on a side, or about 268 megapixels in total, are refused. Phones may have lower limits.
- One ZIP can hold up to about 4 GB.
- HEIC and TIFF files need an internet connection the first time, to download the decoder. Without the font, the page uses a system font.
- SVG scripts, embedded HTML and links to outside files are removed before drawing, so an SVG that depends on them may look different.

## Browser support

Tested in Chromium, using sample files in every supported format. Safari, Firefox and real phones have not been tested yet.

The page uses recent CSS and browser features, so use an up-to-date browser.

## How it works

Everything is in `png-studio.html`, with styles beside the section they belong to and one script at the end.

1. `sniff()` reads the first bytes of a file to find its real format.
2. `decode()` opens the image with the browser, or with a decoder for HEIC and TIFF. SVGs go through `cleanSvg()` first.
3. `convert()` draws the image to a canvas, exports the PNG and makes a thumbnail.
4. `run()` works through the queue one file at a time to limit memory use. A failed file does not stop the rest.
5. `zip()` writes the ZIP without an outside library.

### Common changes

| To change | Edit |
| --- | --- |
| Colours, corners and shadows | The variables under `Tokens` at the top of the styles |
| SVG size choices | The `name="svg"` radio buttons in Settings |
| Decoder versions | `heic()` and `tiff()`. The TIFF scripts also need new `integrity` hashes. |

## Troubleshooting

| Problem | Try |
| --- | --- |
| "Decoder could not be downloaded" | Check your connection or ad blocker, then click **Retry**. |
| "It may be damaged or incomplete" | Open the original in another app to check it, then export it again. |
| "Larger than your browser can handle" | Use a computer, or a smaller copy of the image. |
| Download does nothing | Allow downloads for the page in your browser. |

## Third-party software

PNG Studio uses `heic-to`, `utif2`, `pako` and the Geist font. Each has its own licence, so check them before you redistribute the app. No licence has been chosen for PNG Studio itself.
