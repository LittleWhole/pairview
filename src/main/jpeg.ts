import { promises as fs } from 'node:fs'

export interface EmbeddedThumbnail {
  offset: number
  length: number
}

export function findJpegExifThumbnail(buffer: Buffer): EmbeddedThumbnail | null {
  if (buffer.length < 12 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null
  let cursor = 2

  while (cursor + 4 <= buffer.length) {
    if (buffer[cursor] !== 0xff) return null
    if (buffer[cursor + 1] === 0xff) {
      cursor += 1
      continue
    }
    const marker = buffer[cursor + 1]
    cursor += 2
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (marker === 0xda || cursor + 2 > buffer.length) break
    const segmentLength = buffer.readUInt16BE(cursor)
    if (segmentLength < 2 || cursor + segmentLength > buffer.length) break

    if (marker === 0xe1 && segmentLength >= 14 && buffer.toString('ascii', cursor + 2, cursor + 8) === 'Exif\0\0') {
      const tiff = cursor + 8
      const thumbnail = findTiffThumbnail(buffer, tiff, cursor + segmentLength)
      if (thumbnail) return thumbnail
    }
    cursor += segmentLength
  }
  return null
}

function findTiffThumbnail(buffer: Buffer, tiff: number, end: number): EmbeddedThumbnail | null {
  if (tiff + 8 > end) return null
  const byteOrder = buffer.toString('ascii', tiff, tiff + 2)
  if (byteOrder !== 'II' && byteOrder !== 'MM') return null
  const littleEndian = byteOrder === 'II'
  const read16 = (offset: number) => littleEndian ? buffer.readUInt16LE(offset) : buffer.readUInt16BE(offset)
  const read32 = (offset: number) => littleEndian ? buffer.readUInt32LE(offset) : buffer.readUInt32BE(offset)
  if (read16(tiff + 2) !== 42) return null

  const firstIfd = tiff + read32(tiff + 4)
  if (firstIfd + 2 > end) return null
  const count = read16(firstIfd)
  const nextIfdPosition = firstIfd + 2 + count * 12
  if (nextIfdPosition + 4 > end) return null
  const thumbnailIfd = tiff + read32(nextIfdPosition)
  if (thumbnailIfd <= tiff || thumbnailIfd + 2 > end) return null

  const thumbnailCount = read16(thumbnailIfd)
  let offset: number | null = null
  let length: number | null = null
  for (let index = 0; index < thumbnailCount; index += 1) {
    const entry = thumbnailIfd + 2 + index * 12
    if (entry + 12 > end) return null
    const tag = read16(entry)
    if (tag === 0x0201) offset = tiff + read32(entry + 8)
    if (tag === 0x0202) length = read32(entry + 8)
  }

  if (offset === null || length === null || length < 16 || length > 4 * 1024 * 1024) return null
  return { offset, length }
}

export async function extractJpegExifThumbnail(filePath: string): Promise<Buffer | null> {
  const handle = await fs.open(filePath, 'r')
  try {
    const stat = await handle.stat()
    const header = Buffer.alloc(Math.min(256 * 1024, stat.size))
    const { bytesRead } = await handle.read(header, 0, header.length, 0)
    const location = findJpegExifThumbnail(header.subarray(0, bytesRead))
    if (!location || location.offset + location.length > stat.size) return null
    const thumbnail = Buffer.alloc(location.length)
    const result = await handle.read(thumbnail, 0, location.length, location.offset)
    if (result.bytesRead !== location.length) return null
    return thumbnail
  } finally {
    await handle.close()
  }
}
