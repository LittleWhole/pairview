import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'

const lock = JSON.parse(await fs.readFile('package-lock.json', 'utf8'))
const target = 'packaging/flathub/generated-sources.json'
const sources = JSON.parse(await fs.readFile(target, 'utf8'))
const urls = new Set(sources.map(source => source.url))
const additions = new Map()

for (const entry of Object.values(lock.packages)) {
  if (!entry.resolved || !entry.integrity || urls.has(entry.resolved) || additions.has(entry.resolved)) continue
  const separator = entry.integrity.indexOf('-')
  const algorithm = entry.integrity.slice(0, separator)
  const digest = Buffer.from(entry.integrity.slice(separator + 1), 'base64').toString('hex')
  additions.set(entry.resolved, {
    type: 'file',
    url: entry.resolved,
    [algorithm]: digest,
    'dest-filename': digest.slice(4),
    dest: `flatpak-node/npm-cache/_cacache/content-v2/${algorithm}/${digest.slice(0, 2)}/${digest.slice(2, 4)}`,
    integrity: entry.integrity
  })
}
sources.unshift(...additions.values())

const indexedUrls = new Set(sources.flatMap(source => {
  if (!source.contents) return []
  try {
    return [JSON.parse(source.contents.split('\t')[1]).metadata.url]
  } catch {
    return []
  }
}))
const missingIndexes = sources.filter(source => source.type === 'file' && source.url && source.dest?.includes('/content-v2/') && !indexedUrls.has(source.url))
const queue = [...missingIndexes]
const indexes = []

async function worker() {
  while (queue.length) {
    const source = queue.shift()
    let response = await fetch(source.url, { method: 'HEAD', signal: AbortSignal.timeout(15000) })
    let size = Number(response.headers.get('content-length'))
    if (!response.ok || !size) {
      response = await fetch(source.url, { signal: AbortSignal.timeout(30000) })
      if (!response.ok) throw new Error(`Could not size ${source.url}: ${response.status}`)
      size = (await response.arrayBuffer()).byteLength
    }
    const integrity = source.integrity ?? Object.keys(lock.packages).map(key => lock.packages[key]).find(entry => entry.resolved === source.url)?.integrity
    const key = `make-fetch-happen:request-cache:${source.url}`
    const entry = {
      key,
      integrity,
      time: 0,
      size,
      metadata: { url: source.url, reqHeaders: {}, resHeaders: {} }
    }
    const json = JSON.stringify(entry)
    const prefix = createHash('sha1').update(json).digest('hex')
    const hash = createHash('sha256').update(key).digest('hex')
    indexes.push({
      type: 'inline',
      contents: `${prefix}\t${json}`,
      'dest-filename': hash,
      dest: `flatpak-node/npm-cache/_cacache/index-v5/${hash.slice(0, 2)}/${hash.slice(2, 4)}`
    })
  }
}
await Promise.all(Array.from({ length: Math.min(16, queue.length) }, worker))
for (const source of sources) delete source.integrity
sources.push(...indexes)
await fs.writeFile(target, `${JSON.stringify(sources, null, 4)}\n`)
console.log(`Added ${additions.size} archives and ${indexes.length} cache indexes`)
