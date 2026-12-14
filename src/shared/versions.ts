function versionParts(version: string): number[] {
  return version.replace(/^v/, '').split('-')[0].split('.').map(part => Number.parseInt(part, 10) || 0)
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = versionParts(latest)
  const b = versionParts(current)
  for (let index = 0; index < 3; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0)
    if (difference !== 0) return difference > 0
  }
  return false
}
