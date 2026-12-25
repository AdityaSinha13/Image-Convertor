# Benchmarks: 1.0 and 2.0

Same files, same machine, same browser, each test in a fresh browser window. Times are the middle of three runs, two for the batches of 100 and the slower AI tests, and one for 500 photos and AVIF.

**Machine:** 2 processor cores, 7 GB of memory, headless Chromium, no graphics card. More cores should widen the gap for batches, but that was not measured.

| Test | 1.0 | 2.0 | Faster by | Longest freeze, 1.0 | 2.0 | Peak memory, 1.0 | 2.0 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 MB photo to WebP | 418 ms | 408 ms | 1.0× | 49 ms | 8 ms | 330 MB | 335 MB |
| 10 MB photo to WebP | 2.8 s | 2.7 s | 1.1× | 291 ms | 16 ms | 730 MB | 657 MB |
| 25 MB PNG to WebP | 1.8 s | 1.6 s | 1.1× | 254 ms | 29 ms | 579 MB | 523 MB |
| 50 MB PNG to WebP | 3.3 s | 3.1 s | 1.1× | 476 ms | 49 ms | 858 MB | 743 MB |
| 10 MB photo to PNG | 1.8 s | 1.1 s | 1.6× | 289 ms | 11 ms | 658 MB | 615 MB |
| 96 megapixels to 2,000 px | 1.1 s | 1.0 s | 1.2× | 845 ms | 8 ms | 1,283 MB | 959 MB |
| 10 MB photo to under 1,000 KB | 1.9 s | 1.3 s | 1.5× | 285 ms | 16 ms | 790 MB | 619 MB |
| Export an edited 24 megapixel photo | 4.4 s | 2.3 s | 1.9× | 4.1 s | 15 ms | 1,080 MB | 904 MB |
| Open 100 photos | 5.0 s | 1.6 s | 3.1× | 68 ms | 53 ms | 1,123 MB | 428 MB |
| 100 photos to 800 px JPG | 8.4 s | 2.7 s | 3.1× | 64 ms | 35 ms | 1,127 MB | 427 MB |
| 100 photos to WebP | 24.6 s | 11.3 s | 2.2× | 65 ms | 51 ms | 1,100 MB | 481 MB |
| 500 photos to WebP | 172.6 s | 53.8 s | 3.2× | 279 ms | 161 ms | 1,877 MB | 676 MB |
| 20 photos to AVIF | 21.7 s | 12.0 s | 1.8× | 35 ms | 20 ms | 981 MB | 675 MB |
| AI upscale, 600 × 400, 2 times | 21.1 s | 11.2 s | 1.9× | 90 ms | 114 ms | 775 MB | 925 MB |

"Longest freeze" is the longest time the page could not respond. "Peak memory" is the most the browser's page process used.

**Quality did not change.** For every test above that saves a file, the output files have the same total size in bytes in both versions.

## AI, 3D and storage

| Test | 1.0 | 2.0 |
| --- | --- | --- |
| AI cut-out, Fast, model loaded, on a website | 1.3 s | 784 ms |
| AI cut-out, Better, model loaded, on a website | 2.5 s | 1.4 s |
| The same two, opened from a folder | 1.3 s and 2.5 s | 1.4 s and 2.6 s |
| AI product workflow, 8 photos, on a website | 12.7 s | 7.4 s |
| 3D, one frame of 60 objects with snow, drawn in software | 1,174 ms | 968 ms |
| 3D, shapes and textures in graphics memory for that scene | 79 and 40 | 23 and 14 |
| Save a design with 3 pictures | 36 ms | 15 ms |
| Space used by that design after 6 versions | 103.3 MB | 14.8 MB |
| List 200 projects | 30.8 ms | 6.4 ms |
| Space used by 200 projects sharing one picture | 60.4 MB | 1.1 MB |
| List, search or filter 2,000 assets | Not available | 49 ms |

## Where it is not faster

- **Single photos to WebP** gain under 10%. Nearly all of that time is the browser's own WebP writer. The page no longer freezes, though.
- **AI cut-out from a folder** takes the same time, because extra threads need a website.
- **Opening the app** takes 158 ms instead of 126 ms from a local server. There is more code to load.
- **AI upscaling** uses more memory, because it runs on both cores: 925 MB instead of 775 MB.
- **3D export at 1080p** takes the same time, 2.7 s.

## Not measured

Real graphics cards, WebGPU speed, phones, Firefox and Safari. WebGPU was only checked for correct results, on a software version of it, where the app rightly chose the processor.

## Repeat it

```
python tests/bench/gen.py tests/bench/f
python tests/bench/bench.py . result.json
python tests/bench/extra.py .
```

The sample files come from a fixed seed, so they are always the same. The raw results are in `tests/bench`.
