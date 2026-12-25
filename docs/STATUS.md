# What is done

Milestone 2, "React foundation and design system". 25 December 2026.

## Finished

- **Workspace.** pnpm monorepo, TypeScript in strict mode, ESLint, Prettier, Vitest, Playwright.
- **Image engine** (`packages/image-engine`). The engine of 2.0 as typed modules. Its workers are real files, so making the code smaller can no longer break them.
- **Design system.** The 2.0 colours, type and motion as Tailwind tokens, under the names shadcn/ui expects. Buttons, dialogs, selects, sliders, switches, tooltips, popovers, messages, search and labelled fields.
- **App shell.** Menu, top bar, search (Ctrl K), notifications, themes and accents, shortcuts, error screens, phone layout, deep links, old 2.0 addresses.
- **Converter.** Everything it does in 2.0.
- **Export presets** and **Settings**, because the Converter depends on them.
- **Dashboard.** Drop area, open images, all tools.
- **Workspace memory.** Open images, lists, finished files and options come back after closing the browser. They are kept in a new database called `pixelvolt-3`.
- **Home page.** Same design, crystal and motion as 2.0.

## Not finished

| What                                                                                                              | When                      |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------- |
| 23 of the 25 tools                                                                                                | Milestones 5, 7 to 11, 13 |
| Server, database, accounts, cloud storage                                                                         | Milestones 3 to 6         |
| Six of the eight live demos on the home page. They need the AI and 3D engines, so only two are shown              | Milestones 9 and 10       |
| Opening the example projects from the home page. They are pictures for now                                        | Milestones 8 and 10       |
| Dashboard shortcuts, recent projects and suggestions for each image                                               | With the tools they open  |
| Bringing over projects and images from 2.0. Settings and presets are copied once, if both run at the same address | Milestone 13              |
| Working offline after the first visit                                                                             | Milestone 13              |
| Graphics card setting. The code is in the engine, but only photo edits use it                                     | Milestone 7               |
| Tests in Firefox and Safari                                                                                       | Milestone 14              |

## Different from 2.0 on purpose

- The app no longer opens by double-clicking `index.html`.
- An SVG that had scripts or outside links removed now says so after it is converted too. In 2.0 the note disappeared.
- A file that shrinks to almost nothing says "over 99% smaller" instead of "100% smaller".
- Rows made with earlier options keep full-strength text, because the faded text was hard to read.
- Going back to the home page returns to where you were on it.
