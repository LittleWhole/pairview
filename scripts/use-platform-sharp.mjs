import { execFileSync } from 'node:child_process'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const [platform, architecture] = process.argv.slice(2)
if (!['linux', 'darwin', 'win32'].includes(platform) || !['x64', 'arm64'].includes(architecture)) {
  throw new Error('Usage: node scripts/use-platform-sharp.mjs <linux|darwin|win32> <x64|arm64>')
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sharpPackage = JSON.parse(await fs.readFile(path.join(root, 'node_modules/sharp/package.json'), 'utf8'))
const exifPackage = JSON.parse(await fs.readFile(path.join(root, 'node_modules/exiftool-vendored/package.json'), 'utf8'))
const exifBinary = platform === 'win32' ? 'exiftool-vendored.exe' : 'exiftool-vendored.pl'
const cache = path.join(tmpdir(), 'pairview-native-deps', `${platform}-${architecture}`)
await fs.mkdir(cache, { recursive: true })
// Windows can't spawn npm.cmd without a shell, so reuse the npm CLI that runs this script.
const npm = process.env.npm_execpath ? [process.execPath, process.env.npm_execpath] : ['npm']
execFileSync(npm[0], [
  ...npm.slice(1),
  'install',
  '--prefix', cache,
  '--os', platform,
  '--cpu', architecture,
  '--force',
  '--no-save',
  `sharp@${sharpPackage.version}`,
  `${exifBinary}@${exifPackage.optionalDependencies[exifBinary]}`
], { stdio: 'inherit' })

const sourceModules = path.join(cache, 'node_modules')
const targetModules = path.join(root, 'node_modules')
const targetImg = path.join(targetModules, '@img')
await fs.mkdir(targetImg, { recursive: true })
for (const entry of await fs.readdir(targetImg)) {
  if (entry.startsWith('sharp')) await fs.rm(path.join(targetImg, entry), { recursive: true, force: true })
}
for (const entry of await fs.readdir(path.join(sourceModules, '@img'))) {
  await fs.cp(path.join(sourceModules, '@img', entry), path.join(targetImg, entry), { recursive: true, force: true })
}
await fs.rm(path.join(targetModules, 'sharp'), { recursive: true, force: true })
await fs.cp(path.join(sourceModules, 'sharp'), path.join(targetModules, 'sharp'), { recursive: true })
for (const binary of ['exiftool-vendored.exe', 'exiftool-vendored.pl']) {
  await fs.rm(path.join(targetModules, binary), { recursive: true, force: true })
}
await fs.cp(path.join(sourceModules, exifBinary), path.join(targetModules, exifBinary), { recursive: true })
console.log(`Staged sharp ${sharpPackage.version} and ${exifBinary} for ${platform}/${architecture}`)
