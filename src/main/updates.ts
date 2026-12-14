import { app, net } from 'electron'
import type { UpdateInfo } from '../shared/types'
import { isNewerVersion } from '../shared/versions'

const releaseUrl = 'https://github.com/LittleWhole/pairview/releases/latest'
const apiUrl = 'https://api.github.com/repos/LittleWhole/pairview/releases/latest'


export async function checkForUpdates(): Promise<UpdateInfo> {
  const currentVersion = app.getVersion()
  const response = await net.fetch(apiUrl, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': `Pairview/${currentVersion}`
    },
    signal: AbortSignal.timeout(8000)
  })
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`)
  const release = await response.json() as { tag_name?: string; html_url?: string }
  if (!release.tag_name) throw new Error('No release version found')
  const latestVersion = release.tag_name.replace(/^v/, '')
  return {
    currentVersion,
    latestVersion,
    releaseUrl: release.html_url ?? releaseUrl,
    updateAvailable: isNewerVersion(latestVersion, currentVersion),
    checkedAt: new Date().toISOString()
  }
}
