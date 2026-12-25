# PixelVolt 3.0 (in progress)

PixelVolt is a creative studio that runs in the browser. Version 3 rebuilds it with React, Express and MongoDB.

**This is milestone 3 of 17.** People can create an account, confirm their email address and sign in, and nobody reaches the workspace without that. All 25 tools open inside the app. The Converter and export presets are written for version 3. The others run on the version 2.0 engine from `v2/`, which is unchanged and behind the same sign-in, until they are rewritten. See [docs/STATUS.md](docs/STATUS.md).

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer and nothing else. In a terminal, inside this folder:

```
corepack enable
pnpm install
pnpm dev
```

If `corepack` is blocked on your computer, use `npm install -g pnpm@10.28.0` in its place.

- **PixelVolt** is at http://localhost:5173
- **Your test inbox** is at http://localhost:8025. Codes and password links land there. Nothing is sent to real people.

The first start does three things by itself: it makes `apps/api/.env` with two new secrets, downloads a MongoDB for this project (several hundred MB, once), and starts the test inbox. Accounts are kept in the `.data` folder.

If the MongoDB download is blocked, create a free cluster at [MongoDB Atlas](https://www.mongodb.com/atlas) and put its address after `MONGODB_URI=` in `apps/api/.env`. Or use Docker: `docker compose up -d`, see the first lines of `docker-compose.yml`.

| Command              | What it does                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------- |
| `pnpm dev`           | Runs the app and the server while you work on them                                          |
| `pnpm preview`       | Builds everything and shows it as visitors would get it, at http://localhost:4000           |
| `pnpm build`         | Makes the finished app (`apps/web/dist`) and server (`apps/api/dist`)                       |
| `pnpm start`         | Starts the finished server. Needs a complete `apps/api/.env`                                |
| `pnpm account EMAIL` | Shows, suspends, restores or changes the role of an account                                 |
| `pnpm test`          | Tests of the server, the engine and the app                                                 |
| `pnpm test:browser`  | The whole journey in a real browser. Run `pnpm exec playwright install chromium` once first |
| `pnpm check`         | Types, lint, formatting, all tests and builds                                               |
| `pnpm site`          | Rebuilds the copy for GitHub Pages in the top folder                                        |

## Send real emails

Fill in `apps/api/.env` and start again. Never commit that file.

**SMTP**, for example Gmail with an [app password](https://support.google.com/accounts/answer/185833):

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=you@gmail.com
SMTP_PASSWORD=the app password, not your own password
EMAIL_FROM=PixelVolt <you@gmail.com>
```

**Brevo over HTTPS**, for hosts that block SMTP. Make an API key in Brevo and confirm your sender address there:

```
BREVO_API_KEY=your key
EMAIL_FROM=PixelVolt <hello@your-domain.com>
```

## Put it online

Accounts need a server and a database, so the real app cannot run on GitHub Pages. [docs/DEPLOY.md](docs/DEPLOY.md) has the steps for a host.

The top folder (`index.html`, `assets`, `brand`, `embed`) is a separate copy for GitHub Pages. **It has no accounts, and everything in it, version 2.0 included, is open to everyone.** Once your server runs, turn that copy into a front door whose buttons lead to it:

```
pnpm site --app https://your-address
```

## Where things are

```
apps/web                 the React app
apps/api                 the server: accounts, sessions, emails, and handing out the app
packages/shared          rules that the app and the server share, such as what a good password is
packages/image-engine    opening, editing, resizing and saving images, with no interface code
v2                       PixelVolt 2.0, complete
tools                    running everything locally, the GitHub Pages copy, comparisons with 2.0
docs                     how it is built, how it is tested, how to put it online, what is done
```

## Before you invite the public

- Read the Terms and the Privacy Policy (`apps/web/src/features/legal/Legal.tsx`) and have them checked. They describe what this version does, but nobody qualified has reviewed them.
- Set `VITE_CONTACT_EMAIL`, so people know whom to write to.

## Browsers

Chrome or Edge 123, Firefox 120, Safari 17.5, or newer. The automatic tests run in Chromium only.
