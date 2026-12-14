import type { FolderResult, Photo, PhotoFormat, SortMode } from './types'

export const RAW_EXTENSIONS = new Set([
  '3fr', 'ari', 'arw', 'bay', 'cap', 'cr2', 'cr3', 'crw', 'dcr', 'dcs', 'dng',
  'drf', 'eip', 'erf', 'fff', 'gpr', 'iiq', 'k25', 'kdc', 'mdc', 'mef', 'mos',
  'mrw', 'nef', 'nrw', 'obm', 'orf', 'pef', 'ptx', 'pxn', 'r3d', 'raf', 'raw',
  'rw2', 'rwl', 'rwz', 'sr2', 'srf', 'srw', 'x3f'
])

export const JPEG_EXTENSIONS = new Set(['jpg', 'jpeg', 'jpe', 'jfif'])

export const IMAGE_EXTENSIONS = new Set([
  'png', 'apng', 'bmp', 'dib', 'tif', 'tiff', 'gif', 'webp', 'avif', 'heic', 'heif',
  'hif', 'jxl', 'jp2', 'j2k', 'jpf', 'jpx', 'pnm', 'ppm', 'pgm', 'pbm', 'ico', 'svg'
])

export interface SourceFile {
  name: string
  path: string
  modifiedAt: number
  size: number
}

export function extensionOf(name: string): string {
  const index = name.lastIndexOf('.')
  return index > 0 ? name.slice(index + 1).toLowerCase() : ''
}

export function baseNameOf(name: string): string {
  const extension = extensionOf(name)
  return extension ? name.slice(0, -(extension.length + 1)) : name
}

export function pairFiles(files: SourceFile[], folderPath: string, folderName: string): FolderResult {
  const groups = new Map<string, { jpeg: SourceFile[]; raw: SourceFile[] }>()
  const images: SourceFile[] = []

  for (const file of files) {
    const extension = extensionOf(file.name)
    if (IMAGE_EXTENSIONS.has(extension)) {
      images.push(file)
      continue
    }
    const isJpeg = JPEG_EXTENSIONS.has(extension)
    const isRaw = RAW_EXTENSIONS.has(extension)
    if (!isJpeg && !isRaw) continue

    const key = baseNameOf(file.name).toLocaleLowerCase()
    const group = groups.get(key) ?? { jpeg: [], raw: [] }
    group[isJpeg ? 'jpeg' : 'raw'].push(file)
    groups.set(key, group)
  }

  const photos: Photo[] = []
  let totalBytes = 0

  for (const group of groups.values()) {
    const jpeg = group.jpeg.sort((a, b) => a.name.localeCompare(b.name))[0]
    const raw = group.raw.sort((a, b) => a.name.localeCompare(b.name))[0]
    const source = jpeg ?? raw
    if (!source) continue

    const kind = jpeg && raw ? 'pair' : jpeg ? 'jpeg' : 'raw'
    photos.push({
      id: encodeURIComponent(raw?.path ?? jpeg?.path ?? source.path),
      name: source.name,
      baseName: baseNameOf(source.name),
      kind,
      jpegPath: jpeg?.path,
      rawPath: raw?.path,
      rawExtension: raw ? extensionOf(raw.name).toUpperCase() : undefined,
      modifiedAt: Math.max(jpeg?.modifiedAt ?? 0, raw?.modifiedAt ?? 0),
      jpegBytes: jpeg?.size,
      rawBytes: raw?.size
    })
    totalBytes += (jpeg?.size ?? 0) + (raw?.size ?? 0)
  }

  for (const image of images) {
    photos.push({
      id: encodeURIComponent(image.path),
      name: image.name,
      baseName: baseNameOf(image.name),
      kind: 'image',
      imagePath: image.path,
      imageExtension: extensionOf(image.name).toUpperCase(),
      modifiedAt: image.modifiedAt,
      imageBytes: image.size
    })
    totalBytes += image.size
  }

  return {
    path: folderPath,
    name: folderName,
    photos: photos.sort((a, b) => a.baseName.localeCompare(b.baseName, undefined, { numeric: true })),
    rawCount: photos.filter(photo => photo.rawPath).length,
    pairCount: photos.filter(photo => photo.kind === 'pair').length,
    totalBytes
  }
}

export function sortPhotos(photos: Photo[], mode: SortMode): Photo[] {
  return [...photos].sort((a, b) => {
    if (mode === 'newest') return b.modifiedAt - a.modifiedAt
    if (mode === 'oldest') return a.modifiedAt - b.modifiedAt
    return a.baseName.localeCompare(b.baseName, undefined, { numeric: true })
  })
}

export function pathsForFormat(photos: Photo[], format: PhotoFormat): string[] {
  return photos.flatMap(photo => {
    const path = format === 'jpeg' ? photo.jpegPath : format === 'raw' ? photo.rawPath : photo.imagePath
    return path ? [path] : []
  })
}

export function pathsForDrag(photos: Photo[], format: PhotoFormat): string[] {
  return [...new Set([...pathsForFormat(photos, format), ...pathsForFormat(photos, 'original')])]
}

export function formatBytes(bytes = 0, precision = 1): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(value >= 100 ? 0 : precision)} ${units[unit]}`
}
