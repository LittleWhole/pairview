import assert from 'node:assert/strict'
import test from 'node:test'
import { photoPathsFromArguments } from './file-args.ts'

test('accepts absolute RAW and JPEG paths from open-with launchers', () => {
  assert.deepEqual(photoPathsFromArguments([
    'pairview',
    '--no-sandbox',
    '/photos/DSCF0001.RAF',
    'C:\\photos\\DSC_0002.NEF',
    '/photos/readme.txt',
    '/photos/graphic.png',
    '/photos/phone.HEIC',
    'relative.jpg'
  ]), ['/photos/DSCF0001.RAF', 'C:\\photos\\DSC_0002.NEF', '/photos/graphic.png', '/photos/phone.HEIC'])
})
