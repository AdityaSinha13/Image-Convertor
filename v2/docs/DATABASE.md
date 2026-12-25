# Storage

Everything is kept in this browser, in IndexedDB, through [Dexie](https://dexie.org). Nothing is sent anywhere. `js/database` holds all of it, and the rest of the app only talks to the repositories.

```
screens  →  repositories  →  Store (db.js)  →  Dexie  →  IndexedDB
                                   └→ memory, for this visit only, if the browser blocks storage
```

## Tables (database `pixelvolt`, version 1)

| Table | Holds |
| --- | --- |
| `projects` | One card for each project: name, type, dates, version number, status |
| `documents` | The editable work, kept apart so that lists open quickly |
| `projectHistory` | Up to 20 versions of each project |
| `assets`, `folders` | The asset library, with tags, favourites and folders |
| `images`, `jobs` | The open workspace, and the Converter, Compressor and Resizer lists |
| `workflows`, `materials`, `templates`, `swatches` | The library. `swatches` holds palettes and gradients |
| `userSettings` | Settings, presets and performance choices. A small copy stays in localStorage so the right theme shows at once |
| `taskHistory` | The last 500 tasks: kind, time taken and errors. No file names |
| `blobs` | Every file once, named by its SHA-256 |
| `thumbnails` | Small pictures, kept apart from the originals |
| `meta` | Dates of the last backup and of the move from older versions |

**Files are stored once.** A project, its 20 versions and an asset can all use the same photo without a second copy. A file that nothing uses any more is removed soon after the next start, or at once from **Storage**.

**A save is all or nothing.** A project's card, document and version are written in one transaction. The files are written before it, so a project never points at a file that is not there.

## Versions of the database

`SCHEMA` in `schema.js` is a list. To change the layout, add the next number with an `upgrade` step, and never edit a released one. Each upgrade runs in one transaction, so if it fails the data stays exactly as it was.

## Moving from PNG Studio Ultra and PixelVolt 1.0

On first start, projects, versions and library items are copied from the old database, `png-studio-ultra`. The old one is only read. An interrupted move carries on next time, and anything unreadable is counted and reported. You can delete the old copy in **Storage** once you have checked your projects.

## Backup and recovery

A backup is an ordinary ZIP: `manifest.json`, one JSON file for each table, and the files. The manifest lists the size and checksum of every part.

- **Restore** checks everything first, then shows what it found. Nothing is written until you choose.
- **Add** keeps what you have. When an item is in both places, the newer one wins.
- **Replace** erases first, and asks twice.
- A damaged part is left out and counted, and the rest can still be restored. A cut-off file is refused.
- Open workspace images are not in backups.

**Check the storage** looks for projects without content, content without a project, missing files and unreadable records, and can repair the first two. If the database cannot be opened at all, the Storage screen offers to rescue what still reads.

PixelVolt never deletes projects by itself.

## Two tabs

Projects can be saved from any tab. Only the first tab keeps its workspace, so that two tabs do not overwrite each other. If the same project is open in both, the last save wins, and the other one is in the version history if it was saved as a version.

## Adding sync later

Rows have unique ids and dates, files are named by content, and deleted projects are marked before they are erased. Those are the parts a sync service needs. None is included, and the app does not depend on one.
