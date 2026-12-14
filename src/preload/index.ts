import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { DropResult, FolderResult, PairviewApi, PhotoFormat } from '../shared/types'

const api: PairviewApi = {
  openFolder: () => ipcRenderer.invoke('folder:open'),
  loadFolder: (path: string) => ipcRenderer.invoke('folder:load', path) as Promise<FolderResult>,
  openDroppedPaths: (paths: string[]) => ipcRenderer.invoke('drop:open', paths),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  getFolderMetadata: (path: string) => ipcRenderer.invoke('folder:metadata', path),
  getPhotoMetadata: (path: string) => ipcRenderer.invoke('photo:metadata', path),
  getRecentFolders: () => ipcRenderer.invoke('folders:recent'),
  getVersion: () => ipcRenderer.invoke('app:version'),
  checkForUpdates: () => ipcRenderer.invoke('updates:check'),
  openExternal: (url: string) => ipcRenderer.invoke('app:open-external', url),
  getInitialOpen: () => ipcRenderer.invoke('app:initial-open'),
  onOpenPaths: callback => {
    const listener = (_event: Electron.IpcRendererEvent, result: DropResult) => callback(result)
    ipcRenderer.on('app:open-paths', listener)
    return () => ipcRenderer.removeListener('app:open-paths', listener)
  },
  clearRecentFolders: () => ipcRenderer.invoke('folders:clear'),
  copyFiles: (paths: string[]) => ipcRenderer.invoke('files:copy', paths),
  exportFiles: (paths: string[]) => ipcRenderer.invoke('files:export', paths),
  revealFile: (path: string) => ipcRenderer.invoke('files:reveal', path),
  startDrag: (paths: string[], format: PhotoFormat) => ipcRenderer.send('files:drag', paths, format),
  showPhotoMenu: (photoId: string) => ipcRenderer.send('photo:menu', photoId),
  onMenuCommand: callback => {
    const listener = (_event: Electron.IpcRendererEvent, command: string, photoId?: string) => callback(command, photoId)
    ipcRenderer.on('menu:command', listener)
    return () => ipcRenderer.removeListener('menu:command', listener)
  },
  platform: process.platform
}

contextBridge.exposeInMainWorld('pairview', api)
