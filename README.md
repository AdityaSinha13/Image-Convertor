# PixelVolt 3.0 (in progress)

PixelVolt is a creative studio that runs in the browser. Version 3 rebuilds it in React and TypeScript, so that it can grow accounts, cloud projects and server processing. Tools move over a group at a time.

**This is milestone 2 of 15.** The home page, the app shell and the Converter are finished. Everything else is marked "not in version 3 yet" in the app and still works in PixelVolt 2.0, which this project does not touch. See [docs/STATUS.md](docs/STATUS.md).

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer. In a terminal, inside this folder:

```
corepack enable
pnpm install
pnpm dev
```

Then open http://localhost:5173.

If `corepack` is blocked on your computer, use `npm install -g pnpm@10.28.0` in its place.

| Command             | What it does                                                                      |
| ------------------- | --------------------------------------------------------------------------------- |
| `pnpm dev`          | Runs the app while you work on it                                                 |
| `pnpm build`        | Makes the finished app in `apps/web/dist`                                         |
| `pnpm build:static` | Makes a copy for plain file hosts such as GitHub Pages, in `apps/web/dist-static` |
| `pnpm preview`      | Shows the finished app at http://localhost:4173                                   |
| `pnpm test`         | Unit and component tests                                                          |
| `pnpm test:browser` | Tests in a real browser. Run `pnpm exec playwright install chromium` once first   |
| `pnpm check`        | Types, lint, formatting, all tests and both builds                                |

`pnpm build` needs a host that sends unknown addresses to `index.html`. `pnpm build:static` does not: its addresses look like `/#/app`.

Opening `index.html` by double-clicking works in 2.0 but not here. Browsers refuse to load modern modules from a folder, so use one of the commands above or a host.

## Where things are

```
apps/web                 the React app
packages/image-engine    opening, editing, resizing and saving images, with no interface code
tools                    comparisons with 2.0, and licence collection
docs                     how it is built, how it is tested, what is done
```

`apps/api`, `apps/worker` and the other shared packages are added in the milestones that need them.

## Browsers

Chrome or Edge 123, Firefox 120, Safari 17.5, or newer. The automatic tests run in Chromium only.

## Settings

Copy `apps/web/.env.example` to `apps/web/.env.local`. Set `VITE_V2_URL` to the address of your PixelVolt 2.0 and every tool that has not moved yet links to it.
