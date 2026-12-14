import assert from 'node:assert/strict'
import test from 'node:test'
import { findJpegExifThumbnail } from './jpeg.ts'

test('locates an EXIF JPEG thumbnail without reading image pixels', () => {
  const tiff = Buffer.alloc(44)
  tiff.write('II', 0, 'ascii')
  tiff.writeUInt16LE(42, 2)
  tiff.writeUInt32LE(8, 4)
  tiff.writeUInt16LE(0, 8)
  tiff.writeUInt32LE(14, 10)
  tiff.writeUInt16LE(2, 14)
  tiff.writeUInt16LE(0x0201, 16)
  tiff.writeUInt16LE(4, 18)
  tiff.writeUInt32LE(1, 20)
  tiff.writeUInt32LE(tiff.length, 24)
  tiff.writeUInt16LE(0x0202, 28)
  tiff.writeUInt16LE(4, 30)
  tiff.writeUInt32LE(1, 32)
  tiff.writeUInt32LE(16, 36)

  const jpeg = Buffer.alloc(12 + tiff.length + 16)
  jpeg.writeUInt16BE(0xffd8, 0)
  jpeg.writeUInt16BE(0xffe1, 2)
  jpeg.writeUInt16BE(8 + tiff.length, 4)
  jpeg.write('Exif\0\0', 6, 'ascii')
  tiff.copy(jpeg, 12)
  jpeg.fill(0x42, 12 + tiff.length)

  assert.deepEqual(findJpegExifThumbnail(jpeg), { offset: 56, length: 16 })
})

test('rejects malformed JPEG and EXIF data safely', () => {
  assert.equal(findJpegExifThumbnail(Buffer.alloc(0)), null)
  assert.equal(findJpegExifThumbnail(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff])), null)
})
