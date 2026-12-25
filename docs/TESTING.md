# How it is tested

Everything here was run on 25 December 2026, in Chromium 1243 (Playwright), on a Linux machine with 2 processor cores and no graphics card.

| What                         | Command             | Result          |
| ---------------------------- | ------------------- | --------------- |
| Engine unit tests            | `pnpm test`         | 65 of 65 passed |
| App unit and component tests | `pnpm test`         | 51 of 51 passed |
| Browser tests                | `pnpm test:browser` | 35 of 35 passed |
| Types, lint, formatting      | `pnpm check`        | No problems     |

Browser tests run against the finished builds, not the development server. Every one of them also fails if the page throws an error or asks any other computer for anything. They include an automatic accessibility check (axe, WCAG 2.2 AA) of each screen in both themes. Automatic checks find only some accessibility problems.

## Compared with 2.0

`node tools/parity.mjs <2.0 folder> <samples folder>` puts the same files through both versions and compares the results byte for byte. 30 files of every kind the app opens, damaged ones included, each with 20 sets of options and 4 sets of photo edits: **654 results, all identical.** The list is in `reports/parity.json`.

`node tools/speed.mjs <2.0 folder> <photos folder>` times both through the same steps. Middle of three runs, reading plus converting:

| Job                       | 2.0          | 3.0          |
| ------------------------- | ------------ | ------------ |
| 100 photos to WebP        | 1.8 + 9.3 s  | 1.8 + 9.7 s  |
| 100 photos to 800 px JPG  | 1.8 + 1.2 s  | 1.8 + 1.4 s  |
| 20 photos to AVIF         | 0.6 + 12.0 s | 0.4 + 12.0 s |
| 10 MB photo to WebP       | 0.4 + 2.4 s  | 0.3 + 2.4 s  |
| 25 MB PNG to WebP         | 0.4 + 1.3 s  | 0.3 + 1.3 s  |
| 10 MB photo under 1000 KB | 0.4 + 1.0 s  | 0.3 + 1.0 s  |

The engine does the same work. With many quick images, drawing the list costs a little more than it did in 2.0.

A list of 1,500 small images was read in 12.0 s and converted in 8.4 s. The longest pause on the page was 0.37 s.

## Not tested

- Firefox and Safari. They could not be installed where this was built.
- Real phones. The phone tests use a phone-sized Chromium with touch.
- A real graphics card. The crystal was drawn by software.
- Screen readers.
