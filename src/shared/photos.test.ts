import assert from 'node:assert/strict'
import test from 'node:test'
import { baseNameOf, formatBytes, pairFiles, pathsForFormat, sortPhotos, type SourceFile } from './photos.ts'

const file = (name: string, modifiedAt = 1): SourceFile => ({
  name,
  path: `/photos/${name}`,
  modifiedAt,
  size: 1024
})

test('pairs RAW and JPEG names case-insensitively', () => {
  const result = pairFiles([
    file('DSCF0001.RAF'),
    file('dscf0001.JPG'),
    file('DSC_0002.NEF'),
    file('DSC_0002.jpeg')
  ], '/photos', 'photos')

  assert.equal(result.photos.length, 2)
  assert.equal(result.pairCount, 2)
  assert.equal(result.rawCount, 2)
  assert.equal(result.photos[0].kind, 'pair')
  assert.equal(result.photos.find(photo => photo.baseName.toLowerCase() === 'dscf0001')?.rawExtension, 'RAF')
})

test('keeps unpaired JPEG and RAW photos visible', () => {
  const result = pairFiles([
    file('single.jpg'),
    file('raw-only.orf'),
    file('notes.txt')
  ], '/photos', 'photos')

  assert.deepEqual(result.photos.map(photo => photo.kind), ['raw', 'jpeg'])
  assert.equal(result.pairCount, 0)
  assert.equal(result.rawCount, 1)
})

test('uses natural filename sorting and date sorting', () => {
  const result = pairFiles([
    file('photo10.jpg', 10),
    file('photo2.jpg', 20),
    file('photo1.jpg', 30)
  ], '/photos', 'photos')

  assert.deepEqual(result.photos.map(photo => photo.baseName), ['photo1', 'photo2', 'photo10'])
  assert.deepEqual(sortPhotos(result.photos, 'newest').map(photo => photo.baseName), ['photo1', 'photo2', 'photo10'])
  assert.deepEqual(sortPhotos(result.photos, 'oldest').map(photo => photo.baseName), ['photo10', 'photo2', 'photo1'])
})

test('exports only existing files in the selected format', () => {
  const result = pairFiles([
    file('one.raf'),
    file('one.jpg'),
    file('two.nef')
  ], '/photos', 'photos')

  assert.deepEqual(pathsForFormat(result.photos, 'jpeg'), ['/photos/one.jpg'])
  assert.deepEqual(pathsForFormat(result.photos, 'raw'), ['/photos/one.raf', '/photos/two.nef'])
})

test('keeps standalone image formats separate from RAW+JPEG pairs', () => {
  const result = pairFiles([
    file('one.raf'),
    file('one.jpg'),
    file('one.png'),
    file('bitmap.bmp'),
    file('scan.tiff'),
    file('phone.heic')
  ], '/photos', 'photos')

  assert.equal(result.photos.length, 5)
  assert.equal(result.pairCount, 1)
  assert.equal(result.photos.filter(photo => photo.kind === 'image').length, 4)
  assert.deepEqual(pathsForFormat(result.photos, 'original').sort(), [
    '/photos/bitmap.bmp',
    '/photos/one.png',
    '/photos/phone.heic',
    '/photos/scan.tiff'
  ])
})

test('extracts base names without altering multi-dot filenames', () => {
  assert.equal(baseNameOf('2026.12.13_001.CR3'), '2026.12.13_001')
  assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB')
})
