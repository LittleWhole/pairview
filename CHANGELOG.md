# Changelog

All notable changes to Pairview are documented here. The project uses semantic versioning and remains on major version `0` during early development.

## [0.4.0] - 2026-12-17

### Added

- Preview settings for click magnification and repeated clicks up to 1000%, followed by a click to fit.
- Ctrl/Cmd plus and minus zoom the preview photo instead of the whole window.
- Right-click a preview or filmstrip thumbnail to copy its JPEG, RAW, or standalone image.
- Unavailable folders are dimmed in Recents. If a drive disconnects or access is denied, Pairview explains how to reconnect or choose another folder.

### Changed

- Pairview uses the same Inter typeface on macOS, Linux, and Windows, even when Inter isn't installed.

## [0.3.2] - 2026-12-15

### Fixed

- Both Intel and Apple Silicon Homebrew ZIPs now include a signed app. Builds without an Apple Developer ID use ad hoc signing and may require first-launch approval.

## [0.3.1] - 2026-12-14

### Added

- MIT license and repository licensing metadata.
- AppStream metadata, screenshot, contributing guidelines, and security policy.
- Submission manifests for Nixpkgs/NUR, Homebrew Cask, Scoop, WinGet, and AUR.
- CI and multi-platform release automation.

### Fixed

- Pair format badges now remain above loaded thumbnails.
- Paired photos show two caption image icons and no decorative dot in the format badge.

## [0.3.0] - 2026-12-14

### Added

- Standalone PNG/APNG, BMP/DIB, TIFF, GIF, WebP, AVIF, HEIC/HEIF/HIF, JPEG XL, JPEG 2000, PNM/PPM/PGM/PBM, ICO, and SVG support.
- Original-file copy, export, drag, metadata, and open-with support for standalone images.
- Browser-native fallback decoding for formats that cannot be resized by Sharp.
- Lazy HEIF/HEIC pixel decoding for HEVC images unsupported by Sharp's prebuilt codecs.
- Standalone-image pairing and open-with tests.

### Fixed

- Aligned the icon's sun and mountain artwork with the rotated front card.

## [0.2.0] - 2026-12-14

### Added

- JPEG and RAW file associations for Linux, Windows, and macOS.
- Open-with command-line handling and macOS open-file events.
- Open-with argument parsing tests.

### Changed

- Deferred native image-library startup until a generated preview is needed.
- Reused instant EXIF thumbnails in the filmstrip instead of rendering separate 240-pixel images.
- Reduced grid working thumbnails to 480 pixels and skipped offscreen rendering work.
- Removed renderer-only packages from production dependencies.

### Fixed

- Folder titles and search controls now use separate header columns and cannot overlap.

## [0.1.2] - 2026-12-14

### Fixed

- Update checks now use Node's standards-compliant redirect handling, including the final release URL on every supported Electron version.

## [0.1.1] - 2026-12-13

### Added

- Linux ARM64 AppImage, DEB, and RPM packages.
- Windows ARM64 ZIP package.

### Fixed

- Update checks now use GitHub's lightweight latest-release redirect instead of the rate-limited API endpoint.

## [0.1.0] - 2026-12-13

### Added

- Automatic RAW+JPEG pairing with unpaired-file support.
- Progressive EXIF-first thumbnails, cached WebP previews, and prioritized full-size rendering.
- Grid search, filtering, sorting, recent folders, and native folder/photo drops.
- Sticky multi-selection with Shift ranges and format-specific copy, export, and external drag.
- Full-screen carousel with click-point zoom up to 1000%, drag panning, two-axis wheel panning, and a wheel-scrollable filmstrip.
- Camera, lens, capture-time, exposure, and image-dimension details.
- Native Nix package, Linux AppImage/DEB/RPM packages, Windows ZIP, and macOS Intel/ARM ZIPs.
- About panel with manual GitHub update checks and semantic version comparison.
- GitHub-ready README, project icon, packaging scripts, and automated tests.

[0.4.0]: https://github.com/LittleWhole/pairview/releases/tag/v0.4.0
[0.3.2]: https://github.com/LittleWhole/pairview/releases/tag/v0.3.2
[0.3.1]: https://github.com/LittleWhole/pairview/releases/tag/v0.3.1
[0.3.0]: https://github.com/LittleWhole/pairview/releases/tag/v0.3.0
[0.2.0]: https://github.com/LittleWhole/pairview/releases/tag/v0.2.0
[0.1.2]: https://github.com/LittleWhole/pairview/releases/tag/v0.1.2
[0.1.1]: https://github.com/LittleWhole/pairview/releases/tag/v0.1.1
[0.1.0]: https://github.com/LittleWhole/pairview/releases/tag/v0.1.0
