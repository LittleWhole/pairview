import { app, net, protocol } from 'electron'
import { exiftool } from 'exiftool-vendored'
import { createHash } from 'node:crypto'
import { constants, promises as fs } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { extractJpegExifThumbnail } from './jpeg'
import { extensionOf } from '../shared/photos'

const pending = new Map<string, Promise<string>>()
const cacheDirectory = () => path.join(app.getPath('userData'), 'preview-cache')
let sharpModule: Promise<typeof import('sharp')> | undefined

function loadSharp() {
  sharpModule ??= import('sharp')
  return sharpModule
}

function createLimiter(limit: number) {
  let active = 0
  const queue: Array<{ start: () => void; priority: number }> = []
  const next = () => {
    active -= 1
    queue.shift()?.start()
  }
  return async <T>(task: () => Promise<T>, priority = 0): Promise<T> => {
    if (active >= limit) {
      await new Promise<void>(resolve => {
        queue.push({ start: resolve, priority })
        queue.sort((a, b) => b.priority - a.priority)
      })
    }
    active += 1
    try {
      return await task()
    } finally {
      next()
    }
  }
}

const renderLimit = createLimiter(2)
const instantRenderLimit = createLimiter(4)

async function sourceForRaw(rawPath: string, instant = false): Promise<Buffer> {
  const tags = instant
    ? ['ThumbnailImage', 'PreviewImage', 'JpgFromRaw'] as const
    : ['PreviewImage', 'JpgFromRaw', 'ThumbnailImage'] as const
  for (const tag of tags) {
    try {
      const buffer = await exiftool.extractBinaryTagToBuffer(tag, rawPath)
      if (buffer?.length) return buffer
    } catch {
      continue
    }
  }
  throw new Error('No embedded JPEG preview found')
}

async function standardImageInput(sourcePath: string): Promise<{
  input: string | Buffer
  raw?: { width: number; height: number; channels: 4 }
}> {
  if (!['heic', 'heif', 'hif'].includes(extensionOf(sourcePath))) return { input: sourcePath }
  const decode = (await import('heic-decode')).default
  const image = await decode({ buffer: new Uint8Array(await fs.readFile(sourcePath)) })
  return {
    input: Buffer.from(image.data.buffer, image.data.byteOffset, image.data.byteLength),
    raw: { width: image.width, height: image.height, channels: 4 }
  }
}

async function makePreview(sourcePath: string, raw: boolean, width: number): Promise<string> {
  const stat = await fs.stat(sourcePath)
  const key = createHash('sha256').update(`${sourcePath}:${stat.mtimeMs}:${stat.size}:${width}`).digest('hex')
  const target = path.join(cacheDirectory(), `${key}.webp`)

  try {
    await fs.access(target, constants.R_OK)
    return target
  } catch {
    const existing = pending.get(target)
    if (existing) return existing

    const task = (async () => {
      const limiter = width <= 96 ? instantRenderLimit : renderLimit
      await limiter(async () => {
        await fs.mkdir(cacheDirectory(), { recursive: true })
        const source = raw ? { input: await sourceForRaw(sourcePath), raw: undefined } : await standardImageInput(sourcePath)
        const temporary = `${target}-${process.pid}-${Date.now()}.tmp`
        const sharp = (await loadSharp()).default
        await sharp(source.input, { limitInputPixels: false, sequentialRead: true, raw: source.raw })
          .rotate()
          .resize({
            width,
            height: width,
            fit: 'inside',
            withoutEnlargement: true,
            kernel: width <= 96 ? sharp.kernel.nearest : sharp.kernel.lanczos3
          })
          .webp({ quality: width > 800 ? 88 : 80, effort: width > 800 ? 2 : 1 })
          .toFile(temporary)
        await fs.rename(temporary, target)
      }, width > 800 ? 1 : 0)
      return target
    })().finally(() => pending.delete(target))

    pending.set(target, task)
    return task
  }
}

async function instantPreview(sourcePath: string, raw: boolean): Promise<Response> {
  const buffer = raw
    ? await instantRenderLimit(() => sourceForRaw(sourcePath, true))
    : await extractJpegExifThumbnail(sourcePath)
  if (buffer?.length) {
    return new Response(new Uint8Array(buffer), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-cache' }
    })
  }
  const fallback = await makePreview(sourcePath, raw, 96)
  return net.fetch(pathToFileURL(fallback).toString())
}

export function registerPreviewProtocol(): void {
  protocol.handle('pairview', async request => {
    const url = new URL(request.url)
    const sourcePath = url.searchParams.get('path')
    if (!sourcePath || !['preview', 'instant'].includes(url.hostname)) {
      return new Response('Invalid preview request', { status: 400 })
    }

    const raw = url.searchParams.get('raw') === '1'
    try {
      if (url.hostname === 'instant') return await instantPreview(sourcePath, raw)
      const width = Math.min(2400, Math.max(240, Number(url.searchParams.get('width')) || 560))
      const preview = await makePreview(sourcePath, raw, width)
      return net.fetch(pathToFileURL(preview).toString())
    } catch (error) {
      if (!raw) return net.fetch(pathToFileURL(sourcePath).toString())
      if (url.hostname === 'preview') console.error(`Preview failed for ${sourcePath}:`, error)
      return new Response('Preview unavailable', { status: 404 })
    }
  })
}

export async function closePreviewExtractor(): Promise<void> {
  await exiftool.end()
}
