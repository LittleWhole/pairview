import { app, dialog } from 'electron'
import { constants, promises as fs } from 'node:fs'
import path from 'node:path'
import { extensionOf, IMAGE_EXTENSIONS, JPEG_EXTENSIONS, pairFiles, RAW_EXTENSIONS, type SourceFile } from '../shared/photos'
import type { FileMetadata, OpenFailure, OpenResult } from '../shared/types'

const recentPath = () => path.join(app.getPath('userData'), 'recent-folders.json')

export async function getRecentFolders(): Promise<string[]> {
  try {
    const folders = JSON.parse(await fs.readFile(recentPath(), 'utf8')) as string[]
    return folders.filter(folder => typeof folder === 'string').slice(0, 8)
  } catch {
    return []
  }
}

async function rememberFolder(folder: string): Promise<void> {
  const folders = [folder, ...(await getRecentFolders()).filter(item => item !== folder)].slice(0, 8)
  await fs.mkdir(path.dirname(recentPath()), { recursive: true })
  await fs.writeFile(recentPath(), JSON.stringify(folders, null, 2))
}

export async function clearRecentFolders(): Promise<void> {
  await fs.rm(recentPath(), { force: true })
}

function accessFailure(path: string, error: unknown, target: OpenFailure['target']): OpenFailure {
  const code = (error as NodeJS.ErrnoException).code
  const reason = code === 'EACCES' || code === 'EPERM' ? 'permission'
    : code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'unavailable'
  return { path, reason, target }
}

async function folderIdentity(folderPath: string): Promise<string | OpenFailure> {
  try {
    const stat = await fs.stat(folderPath, { bigint: true })
    if (!stat.isDirectory()) return { path: folderPath, reason: 'missing', target: 'folder' }
    await fs.access(folderPath, constants.R_OK | constants.X_OK)
    // An unmounted volume can leave a readable but different directory at the same path.
    return `${stat.dev}:${stat.ino}`
  } catch (error) {
    return accessFailure(folderPath, error, 'folder')
  }
}

export async function checkFolder(folderPath: string, expected?: string): Promise<OpenFailure | null> {
  const identity = await folderIdentity(folderPath)
  if (typeof identity !== 'string') return identity
  if (expected && expected !== identity) return { path: folderPath, reason: 'changed', target: 'folder' }
  return null
}

export async function loadFolder(folderPath: string): Promise<OpenResult> {
  const identity = await folderIdentity(folderPath)
  if (typeof identity !== 'string') return identity
  let entries
  try {
    entries = await fs.readdir(folderPath, { withFileTypes: true })
  } catch (error) {
    return accessFailure(folderPath, error, 'folder')
  }
  const supported = entries.filter(entry => {
    if (entry.name.startsWith('.') || (!entry.isFile() && !entry.isSymbolicLink())) return false
    const extension = extensionOf(entry.name)
    return JPEG_EXTENSIONS.has(extension) || RAW_EXTENSIONS.has(extension) || IMAGE_EXTENSIONS.has(extension)
  })

  const files: SourceFile[] = supported.map(entry => ({
    name: entry.name,
    path: path.join(folderPath, entry.name),
    modifiedAt: 0,
    size: 0
  }))

  const folder = pairFiles(files, folderPath, path.basename(folderPath))
  await rememberFolder(folderPath)
  return { folder: { ...folder, identity } }
}

export async function loadFolderMetadata(folderPath: string): Promise<FileMetadata[]> {
  const entries = await fs.readdir(folderPath, { withFileTypes: true })
  const paths = entries.filter(entry => {
    if (entry.name.startsWith('.') || (!entry.isFile() && !entry.isSymbolicLink())) return false
    const extension = extensionOf(entry.name)
    return JPEG_EXTENSIONS.has(extension) || RAW_EXTENSIONS.has(extension) || IMAGE_EXTENSIONS.has(extension)
  }).map(entry => path.join(folderPath, entry.name))
  const metadata: Array<FileMetadata | null> = new Array(paths.length).fill(null)
  let cursor = 0

  const workers = Array.from({ length: Math.min(24, paths.length) }, async () => {
    while (cursor < paths.length) {
      const index = cursor
      cursor += 1
      const filePath = paths[index]
      try {
        const stat = await fs.stat(filePath)
        if (stat.isFile()) metadata[index] = { path: filePath, modifiedAt: stat.mtimeMs, size: stat.size }
      } catch {
        continue
      }
    }
  })
  await Promise.all(workers)
  return metadata.filter((item): item is FileMetadata => Boolean(item))
}

export async function openDroppedPaths(paths: string[]): Promise<OpenResult | null> {
  if (!paths.length) return null
  const source = paths[0]
  let stat
  try {
    stat = await fs.stat(source)
  } catch (error) {
    return accessFailure(source, error, 'item')
  }
  if (stat.isDirectory()) return loadFolder(source)
  const result = await loadFolder(path.dirname(source))
  if ('reason' in result) return result
  const photo = result.folder.photos.find(item => item.jpegPath === source || item.rawPath === source || item.imagePath === source)
  if (!photo) return { path: source, reason: 'unsupported', target: 'item' }
  return { folder: result.folder, photoId: photo.id }
}

export async function chooseFolder(): Promise<OpenResult | null> {
  const result = await dialog.showOpenDialog({
    title: 'Open a photo folder',
    buttonLabel: 'Open folder',
    properties: ['openDirectory']
  })
  return result.canceled || !result.filePaths[0] ? null : loadFolder(result.filePaths[0])
}

export async function exportFiles(paths: string[]): Promise<number> {
  if (!paths.length) return 0
  const result = await dialog.showOpenDialog({
    title: `Export ${paths.length} ${paths.length === 1 ? 'file' : 'files'}`,
    buttonLabel: 'Export here',
    properties: ['openDirectory', 'createDirectory']
  })
  const destination = result.filePaths[0]
  if (result.canceled || !destination) return 0

  let copied = 0
  for (const source of paths) {
    const extension = path.extname(source)
    const basename = path.basename(source, extension)
    let target = path.join(destination, path.basename(source))
    let suffix = 1
    while (true) {
      try {
        await fs.copyFile(source, target, constants.COPYFILE_EXCL)
        copied += 1
        break
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
        target = path.join(destination, `${basename} - ${suffix}${extension}`)
        suffix += 1
      }
    }
  }
  return copied
}
