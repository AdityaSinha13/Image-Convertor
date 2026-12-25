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
- TanStack Query holds things that have to be waited for: the comparison window, and lists from the server.

## Accounts

```
apps/api/src
  config/        settings, MongoDB, Redis, sending mail
  models/        User, Session, VerificationToken, PasswordReset, Avatar
  services/      what happens: registering, codes, signing in, sessions, emails
  controllers/   reads a request, asks a service, answers
  middleware/    who is asking, which role, where from, how often
  emails/        the three letters
  web.ts         hands out the app, and version 2.0
```

- **Who owns what.** `authenticate` puts the signed-in person in `res.locals.auth`. Every function that touches someone's data takes the owner from there. None of them accepts an owner from a request, and a body with a field like `ownerId` is refused. Projects and files will follow the same rule.
- **Sessions** are random tokens in a cookie that scripts cannot read. The database holds only a keyed hash. The token changes while it is used, every hour or every day, and the previous one works for one more minute. A session lasts 12 hours without use, or 30 days with "Remember me".
- **Codes** are stored as a keyed hash, so a copy of the database is not enough to try them all. A code works only in the browser that asked for it. That is what stops someone from registering a stranger's address and waiting for the stranger to confirm it.
- **Passwords** use Argon2id. An unknown address takes as long to refuse as a wrong password.
- **The app** asks `GET /auth/session` when it starts, when the tab comes back into view, and every five minutes. Losing the connection signs nobody out, because the tools work without the server.

### What the lock covers

`web.ts` sends visitors from `/app` and `/v2/` to the sign-in page, and refuses the files of the workspace screens and of version 2.0. The image engine itself is public, because the demos on the home page use it. Images are processed in the browser, so the server protects accounts, their data and the way in. It cannot stop someone who copies the source code from this repository.

## Data in the browser

Each account has its own Dexie database, `pixelvolt-3-` and the account's id, so people who share a browser do not see each other's images. It has four tables: `images`, `jobs`, `blobs`, `meta`. Every id is a UUID, so the same ids can be used on the server later. Version 2.0 keeps its work in a database called `pixelvolt`. This version never opens it, and a test checks that. On the server's address, 2.0 gets a database for each account too: `web.ts` loads a small script before it that puts the account in front of every name.

Settings and presets are kept with the account. `stores/settings-sync.ts` sends each change by itself and remembers what the server has not been told yet, so closing the page or losing the connection loses nothing. How many images run at once, and whether the menu is folded, stay with the device.

Only one tab keeps the workspace. A second tab says so.

## Colours

`styles/theme.css` holds the tokens. The frame with the 2.0 tools gets the same ones. They use `light-dark()`, which has to reach the browser as written. The build is told which browsers to aim for so that it leaves it alone: its replacement works out each colour once for the whole page and breaks the parts of the home page that are always dark.

## Tools that run on the 2.0 engine

A tool with a `milestone` in `app/tools.ts` has not been rewritten yet. The shell shows it in a frame that holds version 2.0 (`features/studio/`). The frame stays open between tools and rests while another screen is in front.

`public/embed/bridge.js` is a plain script that `tool-frame.ts` adds inside the frame. It sees the names 2.0 declares, so no file of 2.0 is changed. It takes over 2.0's addresses, so the browser's history belongs to version 3, and it passes images, edits, removals, settings, messages and "send to the converter" across. Which image here is which one there is written down in `pixelvolt-pairs` in local storage, together with recent removals, so that nothing removed comes back. `public/embed/look.css` hides 2.0's own menu and top bar.

To move a tool to React, give it a route in `app/router.tsx` and remove its `milestone`. The bridge then sends people to the new screen by itself.
