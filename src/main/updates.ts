import { app, net } from 'electron'
import type { UpdateInfo } from '../shared/types'
import { isNewerVersion } from '../shared/versions'

const releaseUrl = 'https://github.com/LittleWhole/pairview/releases/latest'

export async function checkForUpdates(): Promise<UpdateInfo> {
  const currentVersion = app.getVersion()
  const response = await net.fetch(releaseUrl, {
    method: 'HEAD',
    redirect: 'manual',
    headers: { 'User-Agent': `Pairview/${currentVersion}` },
    signal: AbortSignal.timeout(8000)
  })
  const location = response.headers.get('location') ?? response.url
  const match = location.match(/\/releases\/tag\/(v?[^/]+)\/?$/)
  if (!match) throw new Error(response.status === 404 ? 'No releases found' : `GitHub returned ${response.status}`)
  const latestVersion = match[1].replace(/^v/, '')
  return {
    currentVersion,
    latestVersion,
    releaseUrl: location,
    updateAvailable: isNewerVersion(latestVersion, currentVersion),
    checkedAt: new Date().toISOString()
  }
}
