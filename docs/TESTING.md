# How it is tested

Everything here was run on 25 December 2026, in Chromium 1243 (Playwright), on a Linux machine with 2 processor cores and no graphics card.

| What                         | Command             | Result          |
| ---------------------------- | ------------------- | --------------- |
| Server tests                 | `pnpm test`         | 66 of 66 passed |
| Shared rules                 | `pnpm test`         | 29 of 29 passed |
| Engine unit tests            | `pnpm test`         | 65 of 65 passed |
| App unit and component tests | `pnpm test`         | 51 of 51 passed |
| Browser tests                | `pnpm test:browser` | 63 of 63 passed |
| Types, lint, formatting      | `pnpm check`        | No problems     |

The server tests use a real MongoDB and send real emails over SMTP to a test inbox. They were run twice, once counting attempts in MongoDB and once in Redis. The browser tests run the finished app on the finished server, and start from registering.

Every browser test also fails if the page throws an error or asks any other computer for anything. They include an automatic accessibility check (axe, WCAG 2.2 AA) of each screen. Automatic checks find only some accessibility problems.

## Tools on the 2.0 engine: what is covered

All 24 framed screens open by address. Images added, edited and removed on either side arrive on the other and stay that way after a reload. An edit goes along to the Converter. A tool saves a finished file, AI background removal runs, designs are kept, and search, keys, theme and messages reach across. The same on a plain file host. A tool opens after signing in again when the session had ended. The accessibility check covers five of these screens in both themes.

Each tool's own features were tested for version 2.0 and are not all tested again here.

## Accounts: what is covered

| Area              | Checked                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Registration      | Valid, duplicate in any spelling, invalid address, weak and mismatched passwords, two at once, an address that a stranger registered first |
| Codes             | Six digits, hashed, expiry, wrong, reuse, five tries, twelve guesses at once, resending, another browser, mail server refusing the letter  |
| Signing in        | Right and wrong password, unverified, suspended, deleted, remembered or not                                                                |
| Sessions          | Expiry, renewal, signing out here, one device, all devices, other tabs                                                                     |
| Password recovery | Request, made-up, expired, replaced and used links, new password, other devices signed out                                                 |
| Pages             | Every address without signing in, direct addresses, returning to the page that was asked for, links that try to lead elsewhere             |
| Other people      | Another person's sessions, picture, settings and role; two accounts on one computer, version 2.0 included                                  |
| Attacks           | Other sites, missing or foreign security tokens, database commands in place of text, false pictures, too many tries, Redis going away      |

## Compared with 2.0

Run again for this milestone, because the HEIC reader was changed to a build that the server's security rules allow. The speed figures are from milestone 2, and the engine is otherwise the same.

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

## The GitHub Pages site

The site was rehearsed on a local copy of `https://adityasinha13.github.io/Image-Convertor/`, as a visitor who had used 2.0 there before. Version 3 replaced 2.0 at the main address, the old offline helper removed itself, 2.0 opened from `v2/`, a project row written to its database before the change was still there, and no file was missing.

## Not tested

- A real mail service. Letters were read in the test inbox and in a browser, not in Gmail or Outlook. The Brevo connection was never used.
- A real host, and the Docker files. Their build steps were run by hand and the result was started with production settings.
- The MongoDB download of `pnpm dev`, and `pnpm dev` on Windows. It was run on Linux with a MongoDB that was already there.
- An outside security review.
- Firefox and Safari. They could not be installed where this was built.
- Real phones. The phone tests use a phone-sized Chromium with touch.
- A real graphics card. The crystal was drawn by software.
- Screen readers.
