import { extensionOf, JPEG_EXTENSIONS, RAW_EXTENSIONS } from './photos'

export function photoPathsFromArguments(args: string[]): string[] {
  return args.filter(value => {
    const absolute = value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value)
    if (!absolute) return false
    const extension = extensionOf(value)
    return JPEG_EXTENSIONS.has(extension) || RAW_EXTENSIONS.has(extension)
  })
}
