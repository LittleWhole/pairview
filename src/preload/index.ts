import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { OpenResult, PairviewApi, PhotoFormat } from '../shared/types'

const api: PairviewApi = {
  openFolder: () => ipcRenderer.invoke('folder:open'),
  loadFolder: path => ipcRenderer.invoke('folder:load', path),
  checkFolder: (path, identity) => ipcRenderer.invoke('folder:check', path, identity),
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
    const listener = (_event: Electron.IpcRendererEvent, result: OpenResult) => callback(result)
    ipcRenderer.on('app:open-paths', listener)
    return () => ipcRenderer.removeListener('app:open-paths', listener)
  },
  clearRecentFolders: () => ipcRenderer.invoke('folders:clear'),
  copyFiles: (paths: string[]) => ipcRenderer.invoke('files:copy', paths),
  exportFiles: (paths: string[]) => ipcRenderer.invoke('files:export', paths),
  revealFile: (path: string) => ipcRenderer.invoke('files:reveal', path),
  startDrag: (paths: string[], format: PhotoFormat) => ipcRenderer.send('files:drag', paths, format),
  showPhotoMenu: (photoId, context) => ipcRenderer.send('photo:menu', photoId, context),
  onPreviewZoom: callback => {
    const listener = (_event: Electron.IpcRendererEvent, direction: 'in' | 'out') => callback(direction)
    ipcRenderer.on('preview:zoom', listener)
    ipcRenderer.send('preview:active', true)
    return () => {
      ipcRenderer.removeListener('preview:zoom', listener)
      ipcRenderer.send('preview:active', false)
    }
  },
  onMenuCommand: callback => {
    const listener = (_event: Electron.IpcRendererEvent, command: string, photoId?: string) => callback(command, photoId)
    ipcRenderer.on('menu:command', listener)
    return () => ipcRenderer.removeListener('menu:command', listener)
  },
  platform: process.platform
}

contextBridge.exposeInMainWorld('pairview', api)
