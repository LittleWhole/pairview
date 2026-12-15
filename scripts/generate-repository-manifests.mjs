import { createHash } from 'node:crypto'
import { createReadStream, promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'))
const version = pkg.version
const release = `https://github.com/LittleWhole/pairview/releases/download/v${version}`
const homebrewOnly = process.argv.includes('--homebrew-only')
const macFiles = {
  macX64: `Pairview-${version}-mac-x64.zip`,
  macArm: `Pairview-${version}-mac-arm64.zip`
}
const files = homebrewOnly ? macFiles : {
  ...macFiles,
  winX64: `Pairview-${version}-win-x64.zip`,
  winArm: `Pairview-${version}-win-arm64.zip`,
  debX64: `Pairview-${version}-linux-amd64.deb`,
  debArm: `Pairview-${version}-linux-arm64.deb`
}

async function hash(file) {
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(path.join(root, 'dist', file))) digest.update(chunk)
  return digest.digest('hex')
}

const hashes = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([key, file]) => [key, await hash(file)])))

async function output(relative, content) {
  const target = path.join(root, 'packaging', relative)
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, content)
}

await output('homebrew/pairview.rb', `cask "pairview" do
  arch arm: "arm64", intel: "x64"

  version "${version}"
  sha256 arm:   "${hashes.macArm}",
         intel: "${hashes.macX64}"

  url "https://github.com/LittleWhole/pairview/releases/download/v#{version}/Pairview-#{version}-mac-#{arch}.zip"
  name "Pairview"
  desc "Local-first RAW, JPEG, and general image viewer"
  homepage "https://github.com/LittleWhole/pairview"

  app "Pairview.app"
${process.argv.includes('--notarized') ? '' : `
  caveats <<~EOS
    Pairview is not notarized by Apple. If macOS cannot verify the developer
    and you trust this release, try opening Pairview, then choose Open Anyway
    in System Settings > Privacy & Security.
    If macOS reports damage, see https://github.com/LittleWhole/pairview#install
  EOS
`}
  zap trash: [
    "~/Library/Application Support/pairview",
    "~/Library/Preferences/app.pairview.desktop.plist",
  ]
end
`)

if (homebrewOnly) process.exit(0)

const licenseHash = createHash('sha256').update(await fs.readFile(path.join(root, 'LICENSE'))).digest('hex')
const scoop = {
  version,
  description: 'Local-first RAW, JPEG, and general image viewer',
  homepage: 'https://github.com/LittleWhole/pairview',
  license: { identifier: 'MIT', url: 'https://github.com/LittleWhole/pairview/blob/main/LICENSE' },
  architecture: {
    '64bit': { url: `${release}/${files.winX64}`, hash: hashes.winX64 },
    arm64: { url: `${release}/${files.winArm}`, hash: hashes.winArm }
  },
  shortcuts: [['Pairview.exe', 'Pairview']],
  checkver: { github: 'https://github.com/LittleWhole/pairview' },
  autoupdate: {
    architecture: {
      '64bit': { url: `https://github.com/LittleWhole/pairview/releases/download/v$version/Pairview-$version-win-x64.zip` },
      arm64: { url: `https://github.com/LittleWhole/pairview/releases/download/v$version/Pairview-$version-win-arm64.zip` }
    }
  }
}
await output('scoop/pairview.json', `${JSON.stringify(scoop, null, 2)}\n`)

await output('winget/LittleWhole.Pairview.yaml', `# yaml-language-server: $schema=https://aka.ms/winget-manifest.version.1.9.0.schema.json

PackageIdentifier: LittleWhole.Pairview
PackageVersion: ${version}
DefaultLocale: en-US
ManifestType: version
ManifestVersion: 1.9.0
`)
await output('winget/LittleWhole.Pairview.locale.en-US.yaml', `# yaml-language-server: $schema=https://aka.ms/winget-manifest.defaultLocale.1.9.0.schema.json

PackageIdentifier: LittleWhole.Pairview
PackageVersion: ${version}
PackageLocale: en-US
Publisher: LittleWhole
PublisherUrl: https://github.com/LittleWhole
PublisherSupportUrl: https://github.com/LittleWhole/pairview/issues
PackageName: Pairview
PackageUrl: https://github.com/LittleWhole/pairview
License: MIT
LicenseUrl: https://github.com/LittleWhole/pairview/blob/main/LICENSE
ShortDescription: Local-first RAW, JPEG, and general image viewer
Description: Pairview pairs RAW and JPEG files, supports common standalone image formats, and provides fast previews, metadata, zooming, and format-specific export.
Tags: [photography, raw, jpeg, image-viewer, electron]
ReleaseNotesUrl: https://github.com/LittleWhole/pairview/releases/tag/v${version}
ManifestType: defaultLocale
ManifestVersion: 1.9.0
`)
await output('winget/LittleWhole.Pairview.installer.yaml', `# yaml-language-server: $schema=https://aka.ms/winget-manifest.installer.1.9.0.schema.json

PackageIdentifier: LittleWhole.Pairview
PackageVersion: ${version}
InstallerType: zip
NestedInstallerType: portable
NestedInstallerFiles:
  - RelativeFilePath: Pairview.exe
    PortableCommandAlias: pairview
ReleaseDate: '2026-12-14'
Installers:
  - Architecture: x64
    InstallerUrl: ${release}/${files.winX64}
    InstallerSha256: ${hashes.winX64.toUpperCase()}
  - Architecture: arm64
    InstallerUrl: ${release}/${files.winArm}
    InstallerSha256: ${hashes.winArm.toUpperCase()}
ManifestType: installer
ManifestVersion: 1.9.0
`)

const pkgbuild = `pkgname=pairview-bin
pkgver=${version}
pkgrel=1
pkgdesc='Local-first RAW, JPEG, and general image viewer'
arch=('x86_64' 'aarch64')
url='https://github.com/LittleWhole/pairview'
license=('MIT')
depends=('gtk3' 'libnotify' 'nss' 'libxss' 'xdg-utils' 'at-spi2-core' 'perl' 'wl-clipboard')
provides=('pairview')
conflicts=('pairview')
options=(!strip)
source=('LICENSE::https://raw.githubusercontent.com/LittleWhole/pairview/v${version}/LICENSE')
source_x86_64=("pairview-${version}-x86_64.deb::${release}/${files.debX64}")
source_aarch64=("pairview-${version}-aarch64.deb::${release}/${files.debArm}")
sha256sums=('${licenseHash}')
sha256sums_x86_64=('${hashes.debX64}')
sha256sums_aarch64=('${hashes.debArm}')

package() {
  bsdtar -xf data.tar.* -C "$pkgdir"
  install -Dm644 "$srcdir/LICENSE" "$pkgdir/usr/share/licenses/$pkgname/LICENSE"
}
`
await output('aur/PKGBUILD', pkgbuild)
await output('aur/.SRCINFO', `pkgbase = pairview-bin
\tpkgdesc = Local-first RAW, JPEG, and general image viewer
\tpkgver = ${version}
\tpkgrel = 1
\turl = https://github.com/LittleWhole/pairview
\tarch = x86_64
\tarch = aarch64
\tlicense = MIT
\tdepends = gtk3
\tdepends = libnotify
\tdepends = nss
\tdepends = libxss
\tdepends = xdg-utils
\tdepends = at-spi2-core
\tdepends = perl
\tdepends = wl-clipboard
\tprovides = pairview
\tconflicts = pairview
\toptions = !strip
\tsource = LICENSE::https://raw.githubusercontent.com/LittleWhole/pairview/v${version}/LICENSE
\tsha256sums = ${licenseHash}
\tsource_x86_64 = pairview-${version}-x86_64.deb::${release}/${files.debX64}
\tsha256sums_x86_64 = ${hashes.debX64}
\tsource_aarch64 = pairview-${version}-aarch64.deb::${release}/${files.debArm}
\tsha256sums_aarch64 = ${hashes.debArm}

pkgname = pairview-bin
`)
console.log(`Generated repository manifests for ${version}`)
