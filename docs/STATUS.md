# What is done

Milestone 3, "Accounts, sign-in and access", and one addition after it. 25 December 2026.

## Added after milestone 3

- **Every tool opens inside version 3.** 23 of the 25 tools, and the Performance page, still run on the version 2.0 engine. The app opens 2.0 in a frame without its menu and top bar, and connects it: one image library both ways, edits that go along to the Converter, one search, one theme, one list of messages. They are rewritten in React in milestones 6 to 13. Until then they work as they did in 2.0.
- **New colours and surfaces.** Ink blue, chalk and citrine. Flat, grained surfaces in place of gradients, glow and glass. The crystal, pictures, logo, emails and the 2.0 tools follow.
- An image that is open in both parts is saved in this browser twice.
- The ready-made templates, palettes and example projects of 2.0 keep their own colours, because they are content.

## New in this milestone

- **Server** (`apps/api`). Express, TypeScript and MongoDB with Mongoose. See [API.md](API.md).
- **Accounts.** Registration, a six-digit code by email, sign-in, "Remember me", forgotten passwords, suspended accounts, roles.
- **Pages.** Sign in, create account, enter the code, forgotten password, new password. The crystal comes apart and what you fill in puts it together, one shard for each digit of the code.
- **The lock.** Nothing under `/app` or `/v2/` opens without a confirmed account, in the page and on the server.
- **Welcome steps.** Name, interests, theme. Every step can be skipped. Interests decide which workspaces come first on the dashboard.
- **Your account.** Profile menu, name, picture, password, devices, preferences.
- **Settings and presets** follow the account.
- **Home page.** Same design. Visitors get Sign in and Create free account. A picture they drop is not opened until they have an account, and then it is waiting for them.
- **Terms and Privacy Policy.** Drafts that say what this version does.
- **Running it.** `pnpm dev` brings its own MongoDB and test inbox. Docker files are there too.

## Finished earlier

The image engine, design system, app shell, Converter, export presets, settings, dashboard and home page.

## Not finished

The order follows the plan of 17 milestones.

| What                                                                          | When               |
| ----------------------------------------------------------------------------- | ------------------ |
| Projects saved to the account                                                 | Milestones 4 and 7 |
| Recent projects, favourites and history on the dashboard                      | Milestone 5, 7     |
| Cloud files and the asset library                                             | Milestone 6        |
| Rewriting the 23 tools that run on the 2.0 engine                             | Milestones 6 to 13 |
| Changing the email address, exporting and deleting an account                 | Milestone 5        |
| Admin panel. Until then: `pnpm account`                                       | Milestone 14       |
| Sharing, notifications from the server                                        | Milestone 15       |
| Bringing over projects from 2.0, and images opened before there were accounts | Milestone 7        |
| Working offline after the first visit                                         | Milestone 16       |
| Tests in Firefox and Safari                                                   | Milestone 17       |

## Good to know

- Images opened in version 3 before this milestone are in a browser database called `pixelvolt-3`. It is left alone, and nothing shows it yet.
- Version 2.0 on the server starts empty for each account. Projects you saved in 2.0 at your GitHub Pages address stay there. To move one, export it there and import it here.
- Version 2.0 on the server has no offline mode, because its offline copy would open without signing in.

## Different from 2.0 on purpose

- The app no longer opens by double-clicking `index.html`.
- An SVG that had scripts or outside links removed now says so after it is converted too. In 2.0 the note disappeared.
- A file that shrinks to almost nothing says "over 99% smaller" instead of "100% smaller".
- Rows made with earlier options keep full-strength text, because the faded text was hard to read.
- Going back to the home page returns to where you were on it.
