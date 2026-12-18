<div align="center">
  <img src="resources/icon.svg" width="112" height="112" alt="Pairview icon" />

  # Pairview

  **A fast, local-first RAW + JPEG photo viewer for Linux, macOS, and Windows.**

  <p>
    <a href="https://github.com/LittleWhole/pairview/releases/latest"><img alt="Version 0.3.2" src="https://img.shields.io/badge/version-0.3.2-4c1c72" /></a>
    <a href="#install"><img alt="Linux, macOS, and Windows" src="https://img.shields.io/badge/platforms-Linux%20%C2%B7%20macOS%20%C2%B7%20Windows-555555" /></a>
    <a href="#nix--nixos"><img alt="Nix flake ready" src="https://img.shields.io/badge/Nix-flake%20ready-5277c3?logo=nixos&logoColor=white" /></a>
    <a href="#privacy"><img alt="Local and private" src="https://img.shields.io/badge/local%20%26%20private-100%25-4c1c72" /></a>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-555555" /></a>
  </p>

  <p>
    <a href="#features">Features</a> ·
    <a href="#install">Install</a> ·
    <a href="#controls">Controls</a> ·
    <a href="#packaging">Packaging</a> ·
    <a href="#development">Development</a>
  </p>

  **[Download the latest release](https://github.com/LittleWhole/pairview/releases/latest)**
</div>

<br />

Pairview pairs matching RAW and JPEG files by filename and handles them as one photo. JPEGs provide fast previews while RAW files remain available for editing and export.

## Screenshots

<div align="center">
  <img src="resources/screenshots/library.png" alt="Pairview library with paired RAW and JPEG landscape photos" width="49%" />
  <img src="resources/screenshots/preview.png" alt="Pairview full-screen preview with metadata and filmstrip" width="49%" />
</div>

Example photography is sourced from Unsplash; see [screenshot credits](resources/screenshots/README.md).

## Features

- **Automatic pairing:** case-insensitive basename matching for JPEG and RAW files, with natural filename sorting and unpaired-file support.
- **Additional image formats:** PNG, BMP, TIFF, GIF, WebP, AVIF, HEIC/HEIF, JPEG XL, JPEG 2000, and more.
- **Fast progressive previews:** embedded EXIF thumbnails appear first, followed by cached working thumbnails and full-size previews.
- **Large-folder support:** filenames appear before file metadata finishes loading, and thumbnail work is concurrency-limited.
- **Full-screen carousel:** click-point zoom, click-to-fit, mouse-drag panning, vertical/horizontal wheel panning, and a filmstrip.
- **EXIF details:** dimensions, megapixels, capture time, camera, lens, ISO, aperture, shutter speed, and focal length.
- **Selection mode:** sticky multi-select with additive clicks and Shift ranges. Photos cannot be opened while a selection is active.
- **File workflows:** copy or export JPEG-only or RAW-only selections, and drag files directly into other applications.
- **File-manager drops:** drop a folder to open it, or drop RAW/JPEG files to open their parent folder and focus the first photo.
- **Open with / default app:** register Pairview for JPEG and popular RAW formats, including command-line and macOS open-file handling.
- **Recents and search:** recent folders, pair/unpaired filters, filename search, sorting, and adjustable grid density.
- **Local and private:** no accounts, telemetry, uploads, or cloud services.

## Supported image and RAW formats

Standalone formats are displayed as individual photos and support original-file copy, export, drag, metadata, and open-with workflows:

- PNG and APNG
- BMP and DIB
- TIFF
- GIF and WebP
- AVIF
- HEIC, HEIF, and HIF
- JPEG XL, JPEG 2000, PNM/PPM/PGM/PBM, ICO, and SVG

Actual decoding depends on the codecs available in the bundled image library and Chromium. Unsupported or damaged files show an unavailable-preview state without affecting the rest of the folder.

Pairview also recognizes RAW formats from major camera manufacturers, including:

- Fujifilm: RAF
- Nikon: NEF, NRW
- Canon: CR2, CR3, CRW
- Olympus/OM System: ORF
- Panasonic: RW2, RWL, RWZ
- Sony: ARW, SR2, SRF
- Pentax: PEF
- Sigma: X3F
- Adobe and others: DNG, GPR, IIQ, PTX, and more

The complete extension list is in `src/shared/photos.ts`. Paired photos use the JPEG for display. RAW-only photos use an embedded camera preview when one is available; Pairview does not develop RAW sensor data.

## Install

### Nix / NixOS

Install into the current user profile:

```sh
nix profile install .
```

Then launch from the application menu or run:

```sh
pairview
```

Build and run without installing:

```sh
nix run
```

Using the classic Nix commands:

```sh
nix-build
./result/bin/pairview
```

The Nix package includes Electron, ExifTool's Perl dependency, and `wl-copy` for reliable Wayland file clipboard integration.

### Prebuilt packages

Generated packages are written to `dist/`:

- Linux: AppImage, DEB, and RPM for x64 and ARM64
- Windows: x64 and ARM64 ZIP
- macOS: Intel x64 and Apple Silicon ARM64 ZIPs

Local builds are unsigned by default. Windows SmartScreen may require approval.

### Opening Pairview on macOS

Install with `brew install --cask littlewhole/pairview/pairview`. To upgrade an existing installation, run `brew update` followed by `brew upgrade --cask pairview`.

Ad hoc signing protects the app's integrity but doesn't verify the developer with Apple. If macOS says it cannot verify the developer and you trust the release, try opening Pairview, then choose **System Settings → Privacy & Security → Open Anyway** if offered.

**“Pairview is damaged” is a different warning.** The 0.3.1 Homebrew ZIPs lack an app signature. Upgrade to 0.3.2 or later. If a newer build reports damage, don't override the warning.

Alternatively, build Pairview from a trusted checkout on your Mac with Node.js 24 and Xcode Command Line Tools. No Apple Developer account is needed:

```sh
npm ci
npm run build
npm run pack:mac:adhoc -- --dir
```

Open the new `Pairview.app` under `dist/mac-arm64/` (Apple Silicon) or `dist/mac/` (Intel), not the old copy in Applications.

### Open with / default photo app

Pairview registers JPEG and popular RAW formats with the operating system. Choose **Pairview** in your file manager's **Open With** dialog, or make it the default for a selected format.

On Linux, JPEG can be made the default from a terminal:

```sh
xdg-mime default pairview.desktop image/jpeg
```

On Windows, use **Open with → Choose another app → Pairview**. On macOS, use **Get Info → Open with → Pairview**, then **Change All** if desired.

## Controls

| Action | Result |
| --- | --- |
| Click a photo | Open the carousel when no selection is active |
| Shift+click | Enter selection mode and select a photo |
| Click in selection mode | Toggle that photo without opening it |
| Shift+click from the selection anchor | Add a range to the selection |
| Escape | Clear the selection, close a menu, or leave the carousel |
| Ctrl/Cmd+A | Select all visible photos |
| Ctrl/Cmd+C | Copy using the selected JPEG/RAW format |
| Ctrl/Cmd+Shift+C | Copy RAW files |
| Space or Enter | Open the active photo when no selection is active |
| Arrow keys | Navigate the grid or carousel |
| `/` | Focus filename search |
| Click a preview image | Zoom at the clicked point; click again to fit by default |
| Ctrl/Cmd + `+` or `-` in preview | Zoom the photo in or out without resizing the interface |
| Right-click a preview or filmstrip thumbnail | Copy its JPEG, RAW, or standalone image file |
| Wheel over the filmstrip | Scroll carousel thumbnails horizontally |
| Drag a zoomed image | Pan without leaving zoom |
| Vertical or horizontal wheel | Pan a zoomed image |
| Shift+vertical wheel | Pan horizontally |

Open **Preview settings** from the gear in the library or preview. Set the click multiplier (default 2.5×) and enable **Keep zooming on each click** to zoom repeatedly up to 1000%. The next click returns to fit. Your choices are saved on this device.

Unavailable folders stay dimmed in **Recents**. If a drive disconnects while you're browsing, reconnect it and choose **Try again**, or choose a different folder. Closing the folder leaves it in Recents.

To drag files into another application, choose JPEG or RAW in the toolbar and drag a photo. With a selection active, the JPEG and RAW buttons in the selection bar provide explicit format-specific dragging and copying.

## Updates and versioning

Pairview uses semantic versioning and remains on major version `0` during early development. The current release is `0.3.2`.

Open **About Pairview** from the top bar to see the installed version and check GitHub for a newer release. Update checks are manual, download nothing automatically, and send no photo or folder information.

## Development

Requirements:

- Node.js 24 or newer
- npm
- Platform tools required by Electron Builder for the desired installer targets

Install and run:

```sh
npm install
npm run dev
```

Create a production build:

```sh
npm run build
npm start
```

On NixOS, build and launch the native Nix package instead:

```sh
npm run start:nix
```

### Checks

```sh
npm run typecheck
npm test
```

Tests cover pairing, sorting, format-specific file selection, malformed JPEG handling, and the embedded EXIF thumbnail parser.

## Packaging

Linux on NixOS:

```sh
npm run dist:linux:nix
```

Windows x64 ZIP from Linux/NixOS:

```sh
npm run dist:win:nix
```

macOS Intel and Apple Silicon ZIPs:

```sh
npm run dist:mac:zip
```

Native-platform installer builds:

```sh
npm run dist:linux
npm run dist:win
npm run dist:mac
```

The full Windows and macOS configurations also include NSIS and DMG targets for compatible build hosts. ARM64 packaging scripts are available for Linux and Windows.

`npmRebuild` is disabled for packaging. `scripts/use-platform-sharp.mjs` stages the correct Sharp and ExifTool binaries for each target instead, preventing host binaries from leaking into cross-platform archives.

## Preview pipeline

Pairview uses several paths to minimize time-to-first-view:

1. Directory entries are paired immediately, without waiting for file stats.
2. A small JPEG-header parser reads at most 256 KiB to locate the embedded EXIF thumbnail.
3. Working WebP thumbnails are generated lazily and cached on disk; the native image library loads only when needed.
4. At most two normal thumbnail renders run concurrently; full-size carousel renders receive queue priority.
5. The carousel displays an instant/working draft while the 2200-pixel preview loads.
6. File sizes and timestamps hydrate in the background with bounded concurrency.
7. Filmstrip thumbnails reuse the instant EXIF path, while offscreen grid and filmstrip items skip rendering work.

Preview caches are stored in Pairview's Electron `userData/preview-cache` directory.

## Project structure

```text
src/main/       Electron main process, native files, metadata, previews, packaging support
src/preload/    Narrow context-bridge API
src/renderer/   React grid, selection, carousel, and interface
src/shared/     Shared types, RAW matching, and tests
scripts/        Platform dependency staging
resources/      Icons and desktop integration
```

## Privacy

Pairview only accesses folders chosen by the user and files explicitly dragged or copied through its interface. Image processing and metadata extraction happen locally. Runtime photo data is never uploaded.

## License

Pairview is available under the [MIT License](LICENSE). The bundled [Inter](https://rsms.me/inter/) typeface is licensed under the [SIL Open Font License 1.1](src/renderer/public/fonts/LICENSE.txt). Other bundled dependencies retain their own licenses.

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines and [SECURITY.md](SECURITY.md) for private vulnerability reporting.
