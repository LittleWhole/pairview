import assert from 'node:assert/strict'
import test from 'node:test'
import { isNewerVersion } from '../shared/versions.ts'

test('compares release versions without treating the current release as an update', () => {
  assert.equal(isNewerVersion('0.2.0', '0.1.0'), true)
  assert.equal(isNewerVersion('0.1.1', '0.1.0'), true)
  assert.equal(isNewerVersion('1.0.0', '0.9.9'), true)
  assert.equal(isNewerVersion('v0.1.0', '0.1.0'), false)
  assert.equal(isNewerVersion('0.1.0', '0.1.1'), false)
})
