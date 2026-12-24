# Testing checklist

Automated checks were run in headless Chromium against the finished files, with outputs opened and measured in a separate image library. "Passed" means it was run and the result was checked. "To do" means it has not been tested.

## Formats

| Check | Status |
| --- | --- |
| Open JPG, PNG, WebP, AVIF, HEIC, TIFF (three kinds), GIF, BMP, SVG | Passed |
| Save PNG, JPG, WebP, AVIF, TIFF, GIF, BMP, with size and colours checked | Passed |
| Built-in WebP encoder, used where the browser has none | Passed |
| Transparency kept from WebP, GIF, AVIF, HEIC and TIFF to PNG | Passed |
| Transparency kept when saving PNG, WebP, AVIF, TIFF and GIF, and filled for JPG and BMP | Passed |
| JPG and TIFF rotation applied | Passed |
| JPG named `.png` detected | Passed |
| Animated GIF and WebP, and a 3-page TIFF, with a clear note | Passed |
| Animated AVIF and animated PNG notes | To do |

## Bad and unsafe files

| Check | Status |
| --- | --- |
| Damaged JPG and HEIC, empty file, text file, invalid SVG: clear message, queue continues | Passed |
| PNG claiming 60,000 × 60,000 pixels refused before decoding | Passed |
| SVG with scripts, event handlers, embedded HTML, `javascript:` links, outside images and hidden CSS imports: nothing ran and nothing was requested | Passed |
| SVG with its own entities refused | Passed |
| No requests to any outside address during the converter, compressor and resizer run | Passed |

## Queue and saving

| Check | Status |
| --- | --- |
| 30 mixed files in one go, and 150 files in one go | Passed |
| Duplicate names made unique, custom names and naming patterns | Passed |
| Pause, resume, cancel, then finish the rest | Passed |
| Remove and undo | Passed |
| Single downloads and ZIP integrity | Passed |
| 40-megapixel photo to WebP, AVIF and PNG | Passed |
| Retry after a failure | To do |
| Separate-file downloads and automatic download | To do |

## Tools

| Check | Status |
| --- | --- |
| Compressor: quality and a 120 KB limit | Passed |
| Resizer: longest side, percentage, fit, pad, crop, stretch, one side only | Passed |
| Editor: crop by pointer and keyboard, export size, undo, redo, reset | Passed |
| Editor: rotation and flips compared with a separate library | Passed |
| Editor: text, text and logo watermark, frame, copy watermark to other images | Passed |
| Background: removal, new colour, trim and centre at 85%, brush and undo | Passed |
| Colours: palette and pixel picker against known colours | Passed |
| Metadata: camera, exposure and location read correctly | Passed |
| Metadata: JPG cleaned with identical pixels, WebP cleaned, batch cleaning | Passed |
| Merge, split, favicon file, duplicates, compare | Passed |
| Workspace: select, range select, reorder, search, filter, bulk remove, undo, bulk export | Passed |
| Settings and presets survive a reload | Passed |
| Straighten accuracy, stacked and grid merge, split by piece size | To do |

## Layout and access

| Check | Status |
| --- | --- |
| Every screen at 320, 390, 740 and 1024 px with nothing cut off sideways | Passed |
| Light and dark themes, accent colour | Passed |
| Keyboard shortcuts, keyboard crop | Passed |
| Conversion inside a copy of Claude's page viewer, including AVIF, HEIC and TIFF | Passed |
| Downloads inside Claude | To do |
| Screen reader pass | To do |
| Safari, Firefox, iPhone and Android | To do |

## Quick manual check on a new browser

1. Open the app and drop in a JPG, a HEIC and a PNG with a clear background.
2. Convert them to WebP, then AVIF, and download the ZIP.
3. Crop one in the Editor, add text, undo, redo and download.
4. Remove the background from a product photo and save it on white.
5. Switch theme, reload, and check the theme is remembered.
