# Changelog

## 2.0

### Storage

- New database with separate tables for projects, versions, assets, workspace, library, settings and task history. Work from earlier versions moves over by itself, and the old copy stays until you delete it.
- Equal files are stored once.
- Images open in the workspace, and the lists in the Converter, Compressor and Resizer, come back after the browser closes. This can be turned off.
- Backup and restore, for everything or a selection, with checksums.
- Recently deleted, a storage check with repair, and a clear message when space runs out.
- New screens: **Assets** and **Storage**.

### Speed

- Images are opened, edited, resized and saved in background workers, several at a time.
- One queue for all heavy work, with pause, cancel, priority and a memory limit.
- Workflows and Ecommerce run several images at once.
- AI upscaling uses every core, and on a website a single model can use up to four threads.
- Optional colour adjustments on the graphics card through WebGPU, used only when a test shows they are faster.
- 3D shares shapes and textures, redraws shadows only when needed, and has quality levels.
- New screen: **Performance**.
- Works offline once opened from a website.

### Fixed

- Rounded frames could leave a faint see-through line where the picture meets its border.
- A logo watermark could be mixed up with another one after a reload.
- The Add images button had no name for screen readers on phones.

### Changed

- Images in the workspace used to be forgotten when the page closed. They are now kept in the browser unless you turn that off in **Storage**.

## 1.0

The first release under the PixelVolt name: new home page with live tools, six workspaces, search, notifications and the new design. Before that, the app was PNG Studio, PNG Studio Pro and PNG Studio Ultra.
