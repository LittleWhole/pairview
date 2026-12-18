export type PhotoFormat = 'jpeg' | 'raw' | 'original'
export type PhotoKind = 'pair' | 'jpeg' | 'raw' | 'image'
export type SortMode = 'name' | 'newest' | 'oldest'

export interface Photo {
  id: string
  name: string
  baseName: string
  kind: PhotoKind
  jpegPath?: string
  rawPath?: string
  imagePath?: string
  rawExtension?: string
  imageExtension?: string
  modifiedAt: number
  capturedAt?: number
  jpegBytes?: number
  rawBytes?: number
  imageBytes?: number
}

export interface FolderResult {
  path: string
  name: string
  photos: Photo[]
  rawCount: number
  pairCount: number
  totalBytes: number
}

export type OpenedFolder = FolderResult & { identity: string }

export interface OpenFailure {
  path: string
  reason: 'missing' | 'permission' | 'changed' | 'unavailable' | 'unsupported'
  target: 'folder' | 'item'
}

export type OpenResult = { folder: OpenedFolder; photoId?: string } | OpenFailure

export interface FileMetadata {
  path: string
  modifiedAt: number
  size: number
}

export interface PhotoMetadata {
  width?: number
  height?: number
  megapixels?: number
  camera?: string
  lens?: string
  capturedAt?: string
  iso?: string | number
  aperture?: number
  shutterSpeed?: string
  focalLength?: string
}

export interface UpdateInfo {
  currentVersion: string
  latestVersion: string
  releaseUrl: string
  updateAvailable: boolean
  checkedAt: string
}

export interface PhotoPreview {
  photo: Photo
  width?: number
  height?: number
  camera?: string
  lens?: string
  settings?: string
}

export interface PairviewApi {
  openFolder: () => Promise<OpenResult | null>
  loadFolder: (path: string) => Promise<OpenResult>
  checkFolder: (path: string, identity?: string) => Promise<OpenFailure | null>
  openDroppedPaths: (paths: string[]) => Promise<OpenResult | null>
  getPathForFile: (file: File) => string
  getFolderMetadata: (path: string) => Promise<FileMetadata[]>
  getPhotoMetadata: (path: string) => Promise<PhotoMetadata>
  getRecentFolders: () => Promise<string[]>
  getVersion: () => Promise<string>
  checkForUpdates: () => Promise<UpdateInfo>
  openExternal: (url: string) => Promise<void>
  getInitialOpen: () => Promise<OpenResult | null>
  onOpenPaths: (callback: (result: OpenResult) => void) => () => void
  clearRecentFolders: () => Promise<void>
  copyFiles: (paths: string[]) => Promise<number>
  exportFiles: (paths: string[]) => Promise<number>
  revealFile: (path: string) => Promise<void>
  startDrag: (paths: string[], format: PhotoFormat) => void
  showPhotoMenu: (photoId: string, context?: 'preview') => void
  onPreviewZoom: (callback: (direction: 'in' | 'out') => void) => () => void
  onMenuCommand: (callback: (command: string, photoId?: string) => void) => () => void
  platform: string
}
