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

Use the `pairview.rb` attached to the GitHub release. Copy it to `packaging/homebrew/pairview.rb` and publish the same file to your tap. Keep ad hoc releases in your own tap. For notarized releases eligible for Homebrew/homebrew-cask, submit it as `Casks/p/pairview.rb`. Before submission, run:

```sh
brew audit --cask --online --strict packaging/homebrew/pairview.rb
```

The cask pins separate Intel and Apple Silicon ZIPs. To regenerate it, download both verified release ZIPs into `dist/` at the matching version and run `npm run manifests -- --homebrew-only`. Append `--notarized` only if both ZIPs passed notarization checks. Do not substitute locally built ZIPs: signing changes the checksums. Use a new version when replacing an unsigned release so installed casks can upgrade.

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

## Flathub

`flathub/app.pairview.desktop.yml`, `generated-sources.json`, and `pairview.sh` form the offline source-build submission. The manifest uses the Electron BaseApp and permits home/removable-media access plus network access for manual update checks.

Validate locally:

```sh
flatpak-builder --show-manifest packaging/flathub/app.pairview.desktop.yml
flatpak-builder --force-clean /tmp/pairview-flatpak-build packaging/flathub/app.pairview.desktop.yml
```

Regenerate npm sources whenever `package-lock.json` changes:

```sh
flatpak-node-generator npm package-lock.json -o packaging/flathub/generated-sources.json
node scripts/complete-flatpak-sources.mjs
```

Submit these files to a new Flathub repository following https://github.com/flathub/flathub/wiki/App-Submission.

## Snap

`snap/snapcraft.yaml` and `snap/pairview.launcher` provide a strict Core24 source build for amd64 and arm64. Build on an Ubuntu Snapcraft host:

```sh
snapcraft -f packaging/snap/snapcraft.yaml --destructive-mode
```

Review removable-media and browser-sandbox permissions with `snap review` before uploading to Snapcraft. The manifest is also validated against Canonical's current JSON schema.

## Signing

With no Apple credentials, the **Release** workflow signs both Mac builds ad hoc and verifies the app inside each ZIP. This requires no paid account. Users may still need to approve the first launch because Apple hasn't verified the developer.

For Developer ID signing and notarization, configure these GitHub Actions secrets:

- `CSC_LINK`: base64-encoded password-protected `.p12` containing the **Developer ID Application** certificate and its private key.
- `CSC_KEY_PASSWORD`: export password for that `.p12`.
- `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`: Apple notarization credentials for the signing team.

With `CSC_LINK` configured, missing credentials or failed signature, stapled ticket, or Gatekeeper checks on either extracted ZIP stop publication. Run **Release** manually on a branch to check both architectures without publishing a tag.
