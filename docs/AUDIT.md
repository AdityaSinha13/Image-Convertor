# Audit of version 1.0

This is what the code and measurements showed before the 2.0 work began. The timings are in `BENCHMARKS.md`.

## How 1.0 was built

Plain scripts with no build step, sharing one scope. Images were decoded, edited and resized on the page's main thread. AVIF, WebP, TIFF and GIF encoding, and the AI models, already ran in workers, one worker for each.

## Bottlenecks

| Found | Effect | Changed in 2.0 |
| --- | --- | --- |
| Images were opened strictly one at a time, on the main thread | 100 thumbnails took 5.0 s | Opened in several workers at once |
| Lists converted one image at a time | One processor core did the work, however many there were | A scheduler runs several, within a memory limit |
| Colour adjustments, sharpening and blur ran on the main thread | The page froze for 4 s on a 24 megapixel photo | Moved to workers, and the loops are faster |
| Every finished image redrew the whole list | 500 images: 56 s to open, 17 s of it frozen | Long lists redraw a few times a second |
| The same photo was decoded once to inspect it and again to convert it | Extra seconds on large files | The worker keeps the picture open |
| AI upscaling left a core idle and used small tiles that overlap a lot | 21 s for a 600 × 400 picture | All cores on small processors, larger tiles |

## Storage gaps

| Found | Risk | Changed in 2.0 |
| --- | --- | --- |
| Every save and version wrote full copies of all pictures | One design with 3 pictures and 6 versions took 103 MB | Each file is stored once |
| Open images and lists lived only in memory | A closed tab lost them | Kept in the browser and brought back |
| No backup of everything, only one project at a time | Clearing the browser lost all work | Full and selective backup, with checks |
| Deleting a project was final after a few seconds | Easy to lose work | Recently deleted |
| Running out of space gave a general error | No way to know what to do | Explained, with tools to free space |
| Settings were only in localStorage | Lost separately from the projects | Stored in the database too |
| Several parts of the app wrote to the database directly | Hard to change safely | One layer of repositories |
| A logo's stored name could clash after a reload | The wrong logo could appear | Unique names |

## Memory

Thumbnails were kept as text, about a third larger than the picture itself. Peak memory for 500 images was 1.9 GB. In the 3D view, 60 objects made from four shapes used 79 separate shapes in graphics memory.

## Order of work

Storage first, then the engine, then connecting the two, then the screens, then the measurements. The app ran after each stage.
