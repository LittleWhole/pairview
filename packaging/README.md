# Repository submissions

This directory contains submission artifacts for package repositories. Generated manifests target the current version and include SHA-256 checksums from `dist/`.

Regenerate them after building all packages:

```sh
npm run manifests
```

## Nixpkgs

`nixpkgs/package.nix` is the source-build expression for `pkgs/by-name/pa/pairview/package.nix`. Validate it against a current nixpkgs checkout before opening a pull request:

```sh
nix-build -E 'with import /path/to/nixpkgs {}; callPackage ./packaging/nixpkgs/package.nix {}'
```

Keep `npmDepsHash` and the source hash synchronized with the release tag. The upstream PR should include only the package expression; the maintainer is identified by GitHub ID in `meta.maintainers`.

## NUR

Copy `nur/default.nix` and `nixpkgs/package.nix` into a NUR repository following https://github.com/nix-community/NUR. Test the repository locally before adding its entry to NUR's repository list.

## Cachix

Create a `pairview` Cachix cache and add `CACHIX_AUTH_TOKEN` to GitHub Actions secrets. Run the manual **Nix binary cache** workflow. Users can then configure the cache with:

```sh
cachix use pairview
nix profile install github:LittleWhole/pairview
```

## Homebrew Cask

Submit `homebrew/pairview.rb` as `Casks/p/pairview.rb` to Homebrew/homebrew-cask. Before submission, run:

```sh
brew audit --cask --online --strict packaging/homebrew/pairview.rb
```

The cask downloads separate Intel and Apple Silicon ZIPs and verifies their hashes.

## Scoop

Add `scoop/pairview.json` to a Scoop bucket. The manifest includes x64/ARM64 packages, GitHub version checks, and autoupdate URLs.

## WinGet

Submit the three `winget/*.yaml` files under `manifests/l/LittleWhole/Pairview/<version>/` in microsoft/winget-pkgs. Validate on Windows:

```powershell
winget validate --manifest packaging\winget
winget install --manifest packaging\winget
```

The current WinGet package uses portable ZIP installers. Native NSIS artifacts from the release workflow can be adopted in a later manifest revision.

## AUR

Publish `aur/PKGBUILD` and `aur/.SRCINFO` to an AUR repository named `pairview-bin`. Validate with `makepkg` and `namcap` before pushing. The package extracts the official DEB and installs the MIT license.

## Flathub and Snap

AppStream metadata, desktop integration, icons, and a clean screenshot are included in `resources/`. Flathub additionally requires an offline Flatpak build with generated npm sources; Snap requires a `snapcraft.yaml`. Those sandbox-specific build manifests should be tested in their respective builders before submission.

## Signing

The release workflow respects Electron Builder's standard signing environment variables. Configure Windows and Apple signing credentials as GitHub secrets before requiring signed installers. Do not commit certificates or passwords.
