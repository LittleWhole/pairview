import { app, BrowserWindow, ipcMain, Menu, protocol, shell } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FolderResult, OpenResult, PhotoFormat } from '../shared/types'
import { photoPathsFromArguments } from '../shared/file-args'
import { copyFilesToClipboard } from './clipboard'
import { checkFolder, chooseFolder, clearRecentFolders, exportFiles, getRecentFolders, loadFolder, loadFolderMetadata, openDroppedPaths } from './library'
import { closePreviewExtractor, registerPreviewProtocol } from './previews'
import { getPhotoMetadata } from './metadata'
import { checkForUpdates } from './updates'

const dirname = path.dirname(fileURLToPath(import.meta.url))
let mainWindow: BrowserWindow | null = null
let currentFolder: FolderResult | null = null
let initialOpen: OpenResult | null = null
const pendingExternalPaths = photoPathsFromArguments(process.argv)

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'pairview',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
  }
])

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 840,
    minHeight: 600,
    backgroundColor: '#202024',
    title: 'Pairview',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 18, y: 18 },
    webPreferences: {
      preload: path.join(dirname, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
      spellcheck: false,
      v8CacheOptions: 'bypassHeatCheck'
    }
  })

  const contents = mainWindow.webContents
  let previewActive = false
  contents.ipc.on('preview:active', (_event, active: boolean) => { previewActive = active })
  contents.on('did-navigate', () => { previewActive = false })
  // Intercept the application menu's zoom accelerators before Electron scales the window.
  contents.on('before-input-event', (event, input) => {
    if (!previewActive || input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) return
    const zoomIn = input.key === '+' || input.key === '=' || input.code === 'NumpadAdd'
    if (!zoomIn && input.key !== '-' && input.key !== '_' && input.code !== 'NumpadSubtract') return
    event.preventDefault()
    contents.send('preview:zoom', zoomIn ? 'in' : 'out')
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(path.join(dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function validPaths(paths: unknown): string[] {
  if (!Array.isArray(paths)) return []
  return paths.filter((item): item is string => typeof item === 'string' && path.isAbsolute(item)).slice(0, 10000)
}

function sendCommand(command: string, photoId?: string): void {
  mainWindow?.webContents.send('menu:command', command, photoId)
}

async function openExternalPaths(paths: string[]): Promise<void> {
  const result = await openDroppedPaths(paths)
  if (!result) return
  if ('folder' in result) currentFolder = result.folder
  if (mainWindow && !mainWindow.webContents.isLoading()) {
    mainWindow.webContents.send('app:open-paths', result)
  } else {
    initialOpen = result
  }
}

app.on('open-file', (event, filePath) => {
  event.preventDefault()
  void openExternalPaths([filePath])
})

function registerIpc(): void {
  ipcMain.handle('folder:open', async () => {
    const result = await chooseFolder()
    if (result && 'folder' in result) currentFolder = result.folder
    return result
  })
  ipcMain.handle('folder:load', async (_event, folderPath: string) => {
    const result = await loadFolder(folderPath)
    if ('folder' in result) currentFolder = result.folder
    return result
  })
  ipcMain.handle('folder:check', (_event, folderPath: string, identity?: string) => checkFolder(folderPath, identity))
  ipcMain.handle('folder:metadata', (_event, folderPath: string) => loadFolderMetadata(folderPath))
  ipcMain.handle('drop:open', async (_event, paths: string[]) => {
    const result = await openDroppedPaths(validPaths(paths))
    if (result && 'folder' in result) currentFolder = result.folder
    return result
  })
  ipcMain.handle('photo:metadata', (_event, filePath: string) => {
    if (!path.isAbsolute(filePath)) throw new Error('Invalid photo path')
    return getPhotoMetadata(filePath)
  })
  ipcMain.handle('folders:recent', () => getRecentFolders())
  ipcMain.handle('app:version', () => app.getVersion())
  ipcMain.handle('app:initial-open', () => {
    const result = initialOpen
    initialOpen = null
    return result
  })
  ipcMain.handle('updates:check', () => checkForUpdates())
  ipcMain.handle('app:open-external', (_event, url: string) => {
    const destination = new URL(url)
    if (destination.protocol === 'https:' && destination.hostname === 'github.com' && destination.pathname.startsWith('/LittleWhole/pairview')) {
      return shell.openExternal(url)
    }
    throw new Error('Unsupported external URL')
  })
  ipcMain.handle('folders:clear', () => clearRecentFolders())
  ipcMain.handle('files:copy', (_event, paths: string[]) => copyFilesToClipboard(validPaths(paths)))
  ipcMain.handle('files:export', (_event, paths: string[]) => exportFiles(validPaths(paths)))
  ipcMain.handle('files:reveal', (_event, filePath: string) => {
    if (path.isAbsolute(filePath)) shell.showItemInFolder(filePath)
  })

  ipcMain.on('files:drag', (event, rawPaths: string[], format: PhotoFormat) => {
    const files = validPaths(rawPaths)
    if (!files.length) return
    const item: Electron.Item = {
      file: files[0],
      icon: path.join(app.getAppPath(), 'resources/drag-icon.png')
    }
    if (files.length > 1) item.files = files
    try {
      event.sender.startDrag(item)
      sendCommand('drag-complete', format)
    } catch (error) {
      console.error('Native drag failed:', error)
      sendCommand('drag-failed', format)
    }
  })

  ipcMain.on('photo:menu', (_event, photoId: string, context?: 'preview') => {
    const photo = currentFolder?.photos.find(item => item.id === photoId)
    if (!photo || !mainWindow) return
    const copyItems: Electron.MenuItemConstructorOptions[] = [
      { label: 'Copy JPEG', enabled: Boolean(photo.jpegPath), accelerator: 'CmdOrCtrl+C', click: () => sendCommand('copy-jpeg', photoId) },
      { label: 'Copy RAW', enabled: Boolean(photo.rawPath), accelerator: 'CmdOrCtrl+Shift+C', click: () => sendCommand('copy-raw', photoId) },
      { label: 'Copy Image', enabled: Boolean(photo.imagePath), click: () => sendCommand('copy-original', photoId) }
    ]
    const template: Electron.MenuItemConstructorOptions[] = context === 'preview' ? copyItems.filter(item => item.enabled) : [
      { label: 'Open preview', accelerator: 'Space', click: () => sendCommand('open-preview', photoId) },
      { type: 'separator' },
      ...copyItems,
      { type: 'separator' },
      { label: 'Export JPEG…', enabled: Boolean(photo.jpegPath), click: () => sendCommand('export-jpeg', photoId) },
      { label: 'Export RAW…', enabled: Boolean(photo.rawPath), click: () => sendCommand('export-raw', photoId) },
      { label: 'Export Image…', enabled: Boolean(photo.imagePath), click: () => sendCommand('export-original', photoId) },
      { type: 'separator' },
      { label: 'Show in file manager', click: () => sendCommand('reveal', photoId) }
    ]
    Menu.buildFromTemplate(template).popup({ window: mainWindow })
  })
}

const hasLock = app.requestSingleInstanceLock()
if (!hasLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, commandLine) => {
    if (mainWindow?.isMinimized()) mainWindow.restore()
    mainWindow?.focus()
    const paths = photoPathsFromArguments(commandLine)
    if (paths.length) void openExternalPaths(paths)
  })

  app.whenReady().then(async () => {
    registerPreviewProtocol()
    registerIpc()
    if (pendingExternalPaths.length) await openExternalPaths(pendingExternalPaths)
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', event => {
  event.preventDefault()
  void closePreviewExtractor().finally(() => app.exit(0))
})
