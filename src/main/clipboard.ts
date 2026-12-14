import * as Electron from 'electron'
import { execFile } from 'node:child_process'
import { pathToFileURL } from 'node:url'

interface LegacyClipboard {
  writeBuffer: (format: string, buffer: Buffer) => void
}

function escapeXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function rawFormat(name: string, buffer: Buffer): [string, Blob] {
  return [`electron application/osclipboard;format="${name}"`, new Blob([new Uint8Array(buffer)])]
}

function copyWithWlCopy(uriList: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = execFile('wl-copy', ['--type', 'text/uri-list'], { timeout: 10000 }, error => {
      if (error) reject(error)
      else resolve()
    })
    child.stdin?.end(uriList)
  })
}

export async function copyFilesToClipboard(paths: string[]): Promise<number> {
  if (!paths.length) return 0

  if (process.platform === 'linux' && process.env.WAYLAND_DISPLAY) {
    try {
      await copyWithWlCopy(paths.map(file => pathToFileURL(file).toString()).join('\r\n'))
      return paths.length
    } catch (error) {
      console.warn('wl-copy unavailable, using Electron clipboard:', error)
    }
  }

  const formats: Record<string, string | Blob> = { 'text/plain': paths.join('\n') }
  const legacyFormats: Array<[string, Buffer]> = []
  if (process.platform === 'win32') {
    const names = Buffer.from(`${paths.join('\0')}\0\0`, 'ucs2')
    const effect = Buffer.from([2, 0, 0, 0])
    legacyFormats.push(['FileNameW', names], ['Preferred DropEffect', effect])
    for (const [name, buffer] of legacyFormats) {
      const [type, payload] = rawFormat(name, buffer)
      formats[type] = payload
    }
  } else if (process.platform === 'darwin') {
    const items = paths.map(file => `<string>${escapeXml(file)}</string>`).join('')
    const plist = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><array>${items}</array></plist>`)
    legacyFormats.push(['NSFilenamesPboardType', plist])
    const [type, payload] = rawFormat('NSFilenamesPboardType', plist)
    formats[type] = payload
  } else {
    const uriList = paths.map(file => pathToFileURL(file).toString()).join('\r\n')
    formats['text/uri-list'] = uriList
    legacyFormats.push(['text/uri-list', Buffer.from(uriList)])
  }

  if (typeof Electron.ClipboardItem === 'function') {
    await Electron.clipboard.write([new Electron.ClipboardItem(formats)])
  } else {
    const legacy = Electron.clipboard as unknown as LegacyClipboard
    for (const [format, buffer] of legacyFormats) legacy.writeBuffer(format, buffer)
  }
  return paths.length
}
