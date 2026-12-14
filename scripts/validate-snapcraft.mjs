import { createRequire } from 'node:module'
import { promises as fs } from 'node:fs'

const require = createRequire(import.meta.url)
const yaml = require('js-yaml')
const Ajv = require('ajv')
const response = await fetch('https://raw.githubusercontent.com/canonical/snapcraft/main/schema/snapcraft.json', {
  signal: AbortSignal.timeout(15000)
})
if (!response.ok) throw new Error(`Could not download Snapcraft schema: ${response.status}`)
const schema = await response.json()
const manifest = yaml.load(await fs.readFile('packaging/snap/snapcraft.yaml', 'utf8'))
const ajv = new Ajv({ strict: false, allErrors: true })
const validate = ajv.compile(schema)
if (!validate(manifest)) throw new Error(JSON.stringify(validate.errors, null, 2))
console.log('Snapcraft schema valid')
