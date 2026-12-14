import { exiftool } from 'exiftool-vendored'
import type { PhotoMetadata } from '../shared/types'

const cache = new Map<string, Promise<PhotoMetadata>>()

function captureTime(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') {
    const date = value as { rawValue?: string; toISOString?: () => string | undefined }
    return date.rawValue ?? date.toISOString?.()
  }
  return undefined
}

async function readMetadata(filePath: string): Promise<PhotoMetadata> {
  const tags = await exiftool.read(filePath, [
    '-fast',
    '-Make',
    '-Model',
    '-LensModel',
    '-LensID',
    '-LensSpec',
    '-DateTimeOriginal',
    '-SubSecDateTimeOriginal',
    '-ISO',
    '-FNumber',
    '-ExposureTime',
    '-FocalLength',
    '-ExifImageWidth',
    '-ExifImageHeight',
    '-ImageWidth',
    '-ImageHeight',
    '-Megapixels'
  ])
  const make = tags.Make?.trim()
  const model = tags.Model?.trim()
  const camera = model && make && model.toLowerCase().startsWith(make.toLowerCase())
    ? model
    : [make, model].filter(Boolean).join(' ') || undefined
  const width = tags.ExifImageWidth ?? tags.ImageWidth
  const height = tags.ExifImageHeight ?? tags.ImageHeight

  return {
    width,
    height,
    megapixels: tags.Megapixels ?? (width && height ? width * height / 1_000_000 : undefined),
    camera,
    lens: tags.LensModel ?? tags.LensID ?? tags.LensSpec,
    capturedAt: captureTime(tags.SubSecDateTimeOriginal ?? tags.DateTimeOriginal),
    iso: tags.ISO,
    aperture: tags.FNumber,
    shutterSpeed: tags.ExposureTime,
    focalLength: tags.FocalLength
  }
}

export function getPhotoMetadata(filePath: string): Promise<PhotoMetadata> {
  const cached = cache.get(filePath)
  if (cached) return cached
  const task = readMetadata(filePath).catch(error => {
    cache.delete(filePath)
    throw error
  })
  cache.set(filePath, task)
  if (cache.size > 256) cache.delete(cache.keys().next().value!)
  return task
}
