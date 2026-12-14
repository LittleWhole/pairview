import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent } from 'react'
import {
  Aperture, ArrowDownUp, Check, CheckCircle2, ChevronDown, Copy, Download, FileBox,
  FileImage, Folder as FolderIcon, FolderOpen, Grid2X2, Images, Image as ImageIcon,
  Info, LoaderCircle, Minus, Plus, RefreshCw, Search, X
} from 'lucide-react'
import { formatBytes, pathsForDrag, pathsForFormat, sortPhotos } from '../shared/photos'
import type { DropResult, FolderResult, Photo, PhotoFormat, SortMode } from '../shared/types'
import PhotoCard from './PhotoCard'
import Preview from './Preview'
import About from './About'

type Filter = 'all' | 'pairs' | 'single'

function formatCount(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString()} ${count === 1 ? singular : plural}`
}

export default function App() {
  const [folder, setFolder] = useState<FolderResult | null>(null)
  const [recentFolders, setRecentFolders] = useState<string[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [activeId, setActiveId] = useState<string | null>(null)
  const [selectionAnchor, setSelectionAnchor] = useState<string | null>(null)
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<SortMode>('name')
  const [copyFormat, setCopyFormat] = useState<PhotoFormat>('jpeg')
  const [cardSize, setCardSize] = useState(225)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [exportMenu, setExportMenu] = useState(false)
  const [dropActive, setDropActive] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const gridRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dropDepth = useRef(0)

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 3200)
  }, [])

  const applyFolder = useCallback((result: FolderResult) => {
    setFolder(result)
    setSelected(new Set())
    setSelectionAnchor(null)
    setActiveId(null)
    setPreviewIndex(null)
    setQuery('')
    setFilter('all')
    setError('')
  }, [])

  const applyOpenResult = useCallback((result: DropResult) => {
    applyFolder(result.folder)
    if (result.photoId) {
      setActiveId(result.photoId)
      setPreviewIndex(sortPhotos(result.folder.photos, sort).findIndex(photo => photo.id === result.photoId))
    }
  }, [applyFolder, sort])

  const loadFolder = useCallback(async (path: string) => {
    setLoading(true)
    try {
      applyFolder(await window.pairview.loadFolder(path))
      setRecentFolders(await window.pairview.getRecentFolders())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open this folder.')
    } finally {
      setLoading(false)
    }
  }, [applyFolder])

  const openFolder = useCallback(async () => {
    setLoading(true)
    try {
      const result = await window.pairview.openFolder()
      if (result) applyFolder(result)
      setRecentFolders(await window.pairview.getRecentFolders())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open this folder.')
    } finally {
      setLoading(false)
    }
  }, [applyFolder])

  const handleDrop = async (event: DragEvent) => {
    event.preventDefault()
    dropDepth.current = 0
    setDropActive(false)
    const paths = Array.from(event.dataTransfer.files).map(file => window.pairview.getPathForFile(file)).filter(Boolean)
    if (!paths.length) return
    setLoading(true)
    try {
      const result = await window.pairview.openDroppedPaths(paths)
      if (!result) return
      applyOpenResult(result)
      setRecentFolders(await window.pairview.getRecentFolders())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open the dropped files.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void window.pairview.getRecentFolders().then(setRecentFolders)
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current)
    }
  }, [])

  useEffect(() => {
    void window.pairview.getInitialOpen().then(result => {
      if (result) applyOpenResult(result)
    }).catch(reason => setError(reason instanceof Error ? reason.message : 'Could not open the requested photo.'))
    return window.pairview.onOpenPaths(result => {
      applyOpenResult(result)
      void window.pairview.getRecentFolders().then(setRecentFolders)
    })
  }, [applyOpenResult])

  useEffect(() => {
    const folderPath = folder?.path
    if (!folderPath) return
    void window.pairview.getFolderMetadata(folderPath).then(metadata => {
      const byPath = new Map(metadata.map(item => [item.path, item]))
      setFolder(current => {
        if (!current || current.path !== folderPath) return current
        const photos = current.photos.map(photo => {
          const jpeg = photo.jpegPath ? byPath.get(photo.jpegPath) : undefined
          const raw = photo.rawPath ? byPath.get(photo.rawPath) : undefined
          const image = photo.imagePath ? byPath.get(photo.imagePath) : undefined
          return {
            ...photo,
            modifiedAt: Math.max(jpeg?.modifiedAt ?? 0, raw?.modifiedAt ?? 0, image?.modifiedAt ?? 0),
            jpegBytes: jpeg?.size,
            rawBytes: raw?.size,
            imageBytes: image?.size
          }
        })
        return {
          ...current,
          photos,
          totalBytes: photos.reduce((total, photo) => total + (photo.jpegBytes ?? 0) + (photo.rawBytes ?? 0) + (photo.imageBytes ?? 0), 0)
        }
      })
    }).catch(() => undefined)
  }, [folder?.path])

  const photos = useMemo(() => {
    if (!folder) return []
    const normalizedQuery = query.trim().toLocaleLowerCase()
    const filtered = folder.photos.filter(photo => {
      const matchesFilter = filter === 'all' || (filter === 'pairs' ? photo.kind === 'pair' : photo.kind !== 'pair')
      return matchesFilter && (!normalizedQuery || photo.name.toLocaleLowerCase().includes(normalizedQuery))
    })
    return sortPhotos(filtered, sort)
  }, [folder, query, filter, sort])

  const selectedPhotos = useMemo(() => folder?.photos.filter(photo => selected.has(photo.id)) ?? [], [folder, selected])
  const activePhoto = folder?.photos.find(photo => photo.id === activeId) ?? null
  const pairCount = folder?.pairCount ?? 0
  const singleCount = (folder?.photos.length ?? 0) - pairCount

  const copyPhotos = useCallback(async (targets: Photo[], format: PhotoFormat) => {
    const paths = pathsForFormat(targets, format)
    if (!paths.length) {
      notify(`No ${format.toUpperCase()} files in this selection`)
      return
    }
    await window.pairview.copyFiles(paths)
    const label = format === 'original' ? 'image' : format.toUpperCase()
    notify(`${formatCount(paths.length, label)} copied — paste into any app`)
  }, [notify])

  const exportPhotos = useCallback(async (format: PhotoFormat, targets = selectedPhotos) => {
    setExportMenu(false)
    const paths = pathsForFormat(targets, format)
    if (!paths.length) {
      notify(`No ${format.toUpperCase()} files in this selection`)
      return
    }
    const count = await window.pairview.exportFiles(paths)
    if (count) notify(`Exported ${formatCount(count, format.toUpperCase())}`)
  }, [selectedPhotos, notify])

  const openPhoto = (photo: Photo) => {
    if (selected.size > 0) return
    setActiveId(photo.id)
    setPreviewIndex(photos.findIndex(item => item.id === photo.id))
  }

  const handleClick = (event: MouseEvent, photo: Photo) => {
    setActiveId(photo.id)
    if (event.shiftKey && selected.size > 0 && selectionAnchor) {
      const anchorIndex = photos.findIndex(item => item.id === selectionAnchor)
      const photoIndex = photos.findIndex(item => item.id === photo.id)
      if (anchorIndex >= 0 && photoIndex >= 0) {
        const [start, end] = anchorIndex < photoIndex ? [anchorIndex, photoIndex] : [photoIndex, anchorIndex]
        const range = photos.slice(start, end + 1).map(item => item.id)
        setSelected(previous => new Set([...previous, ...range]))
        return
      }
    }
    if (event.shiftKey || selected.size > 0) {
      setSelectionAnchor(photo.id)
      setSelected(previous => {
        const next = new Set(previous)
        if (next.has(photo.id)) next.delete(photo.id)
        else next.add(photo.id)
        return next
      })
      return
    }
    openPhoto(photo)
  }

  const handleMenu = (photo: Photo) => {
    setActiveId(photo.id)
    window.pairview.showPhotoMenu(photo.id)
  }

  const handleDrag = (event: DragEvent, photo: Photo) => {
    event.preventDefault()
    const targets = selected.has(photo.id) ? selectedPhotos : [photo]
    window.pairview.startDrag(pathsForDrag(targets, copyFormat), copyFormat)
  }

  const handleActionDrag = (event: DragEvent, format: PhotoFormat) => {
    event.preventDefault()
    window.pairview.startDrag(pathsForFormat(selectedPhotos, format), format)
  }
  useEffect(() => window.pairview.onMenuCommand((command, photoId) => {
    const photo = folder?.photos.find(item => item.id === photoId)
    const targets = photo && !selected.has(photo.id) ? [photo] : selectedPhotos
    if (command === 'open-preview' && photo && selected.size === 0) setPreviewIndex(photos.findIndex(item => item.id === photo.id))
    if (command === 'copy-jpeg') void copyPhotos(targets, 'jpeg')
    if (command === 'copy-raw') void copyPhotos(targets, 'raw')
    if (command === 'copy-original') void copyPhotos(targets, 'original')
    if (command === 'export-jpeg') void exportPhotos('jpeg', targets)
    if (command === 'export-raw') void exportPhotos('raw', targets)
    if (command === 'export-original') void exportPhotos('original', targets)
    if (command === 'reveal' && photo) void window.pairview.revealFile(photo.jpegPath ?? photo.rawPath ?? photo.imagePath ?? '')
    if (command === 'drag-failed') notify('Native drag failed. Use Export or Copy instead.')
  }), [folder, selected, selectedPhotos, photos, copyPhotos, exportPhotos])

  const navigate = useCallback((nextIndex: number) => {
    if (!photos.length) return
    const bounded = Math.max(0, Math.min(photos.length - 1, nextIndex))
    const photo = photos[bounded]
    setActiveId(photo.id)
    setSelected(new Set([photo.id]))
    requestAnimationFrame(() => {
      gridRef.current?.querySelector(`[data-photo-id="${CSS.escape(photo.id)}"]`)?.scrollIntoView({ block: 'nearest' })
    })
  }, [photos])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      const editing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'

      if (event.key === '/' && !editing) {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (event.key === 'Escape') {
        if (exportMenu) setExportMenu(false)
        else if (previewIndex !== null) setPreviewIndex(null)
        else if (editing) searchRef.current?.blur()
        else setSelected(new Set())
        return
      }
      if (editing) return

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault()
        if (previewIndex === null) {
          setSelectionAnchor(photos[0]?.id ?? null)
          setSelected(new Set(photos.map(photo => photo.id)))
        }
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'c') {
        event.preventDefault()
        const targets = selectedPhotos.length ? selectedPhotos : previewIndex !== null ? [photos[previewIndex]] : activePhoto ? [activePhoto] : []
        void copyPhotos(targets, event.shiftKey ? 'raw' : copyFormat)
        return
      }
      if (previewIndex !== null) {
        if (event.key === 'ArrowRight' && previewIndex < photos.length - 1) setPreviewIndex(previewIndex + 1)
        if (event.key === 'ArrowLeft' && previewIndex > 0) setPreviewIndex(previewIndex - 1)
        return
      }
      if (!photos.length) return
      const currentIndex = Math.max(0, photos.findIndex(photo => photo.id === activeId))
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        if (selectedPhotos.length === 0) setPreviewIndex(currentIndex)
        return
      }
      const columns = gridRef.current ? getComputedStyle(gridRef.current).gridTemplateColumns.split(' ').length : 1
      const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }
      if (event.key in offsets) {
        event.preventDefault()
        navigate(currentIndex + offsets[event.key])
      }
      if (event.key === 'Home') navigate(0)
      if (event.key === 'End') navigate(photos.length - 1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [photos, activeId, activePhoto, selectedPhotos, previewIndex, copyFormat, copyPhotos, exportMenu, navigate])

  return (
    <div
      className={`app-shell platform-${window.pairview.platform}`}
      onDragEnter={event => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        dropDepth.current += 1
        setDropActive(true)
      }}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDragLeave={event => {
        if (!event.dataTransfer.types.includes('Files')) return
        dropDepth.current = Math.max(0, dropDepth.current - 1)
        if (dropDepth.current === 0) setDropActive(false)
      }}
      onDrop={event => void handleDrop(event)}
    >
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark"><Aperture size={22} strokeWidth={1.8} /></span>
          <span>pairview</span>
        </div>
        <div className="topbar-title">{folder?.name ?? 'Library'}</div>
        <div className="topbar-actions">
          {folder && (
            <div className="search-box">
              <Search size={16} />
              <input ref={searchRef} value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a photo…" aria-label="Find a photo" />
              {query ? <button onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button> : <kbd>/</kbd>}
            </div>
          )}
          <button className="icon-button about-button" title="About Pairview" onClick={() => setAboutOpen(true)}><Info size={17} /></button>
          <button className="button primary open-folder" onClick={() => void openFolder()} disabled={loading}>
            {loading ? <LoaderCircle size={16} className="spin" /> : <FolderOpen size={16} />}
            {folder ? 'Change folder' : 'Open folder'}
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <nav>
            <div className="sidebar-label">Library</div>
            <button className={`nav-item${filter === 'all' ? ' current' : ''}`} onClick={() => setFilter('all')} disabled={!folder}>
              <Images size={17} /><span>All photos</span><span className="nav-count">{folder?.photos.length ?? 0}</span>
            </button>
            <button className={`nav-item${filter === 'pairs' ? ' current' : ''}`} onClick={() => setFilter('pairs')} disabled={!folder}>
              <Copy size={16} /><span>RAW + JPEG</span><span className="nav-count">{pairCount}</span>
            </button>
            <button className={`nav-item${filter === 'single' ? ' current' : ''}`} onClick={() => setFilter('single')} disabled={!folder}>
              <ImageIcon size={16} /><span>Unpaired</span><span className="nav-count">{singleCount}</span>
            </button>
          </nav>

          <div className="recent-section">
            <div className="sidebar-label recent-label">
              <span>Recents</span>
              {recentFolders.length > 0 && <button title="Clear recent folders" onClick={() => {
                void window.pairview.clearRecentFolders().then(() => setRecentFolders([]))
              }}><X size={13} /></button>}
            </div>
            {recentFolders.length ? recentFolders.map(path => (
              <button key={path} className={`recent-folder${folder?.path === path ? ' current' : ''}`} title={path} onClick={() => void loadFolder(path)}>
                <FolderIcon size={15} />
                <span>{path.split(/[\\/]/).filter(Boolean).pop()}</span>
              </button>
            )) : <p className="no-recents">Folders you open will appear here.</p>}
          </div>

        </aside>

        <main className="main-content">
          {!folder ? (
            <section className="welcome">
              <div className="welcome-art" aria-hidden="true">
                <div className="stack-card stack-back"><FileBox size={30} /></div>
                <div className="stack-card stack-front"><ImageIcon size={34} /></div>
                <span className="stack-link"><Check size={15} /></span>
              </div>
              <h1>Open a photo folder</h1>
              <p>Matching RAW + JPEG files will appear together as one photo.</p>
              <button className="button primary welcome-button" onClick={() => void openFolder()} disabled={loading}>
                {loading ? <LoaderCircle size={18} className="spin" /> : <FolderOpen size={18} />}
                Choose folder
              </button>
              {error && <div className="error-message">{error}</div>}
            </section>
          ) : (
            <>
              <section className="folder-heading">
                <div>
                  <div className="folder-breadcrumb"><FolderIcon size={13} /><span>{folder.path}</span></div>
                  <h1>{folder.name}</h1>
                  <p>{formatCount(photos.length, 'photo')}{query || filter !== 'all' ? ` of ${folder.photos.length}` : ''}<span>·</span>{formatCount(pairCount, 'matched pair')}</p>
                </div>
                <button className="icon-button refresh-button" title="Refresh folder" onClick={() => void loadFolder(folder.path)} disabled={loading}><RefreshCw size={17} className={loading ? 'spin' : ''} /></button>
              </section>

              <section className="content-toolbar">
                <div className="copy-preference">
                  <span>Drag photos as</span>
                  <div className="segmented-control">
                    <button className={copyFormat === 'jpeg' ? 'active' : ''} onClick={() => setCopyFormat('jpeg')}><FileImage size={13} /> JPEG</button>
                    <button className={copyFormat === 'raw' ? 'active' : ''} onClick={() => setCopyFormat('raw')}><FileBox size={13} /> RAW</button>
                  </div>
                </div>
                <div className="view-controls">
                  <div className="sort-control"><ArrowDownUp size={14} /><select value={sort} onChange={event => setSort(event.target.value as SortMode)} aria-label="Sort photos"><option value="name">Name</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select><ChevronDown size={12} /></div>
                  <span className="toolbar-divider" />
                  <button className="icon-button density-button" title="Smaller thumbnails" disabled={cardSize <= 160} onClick={() => setCardSize(size => Math.max(160, size - 25))}><Minus size={15} /></button>
                  <Grid2X2 size={15} className="grid-icon" />
                  <button className="icon-button density-button" title="Larger thumbnails" disabled={cardSize >= 350} onClick={() => setCardSize(size => Math.min(350, size + 25))}><Plus size={15} /></button>
                </div>
              </section>

              <div className="grid-scroll">
                {photos.length ? (
                  <div className="photo-grid" ref={gridRef} style={{ '--card-size': `${cardSize}px` } as React.CSSProperties}>
                    {photos.map(photo => (
                      <PhotoCard
                        key={photo.id}
                        photo={photo}
                        selected={selected.has(photo.id)}
                        active={activeId === photo.id}
                        format={copyFormat}
                        onClick={handleClick}
                        onOpen={openPhoto}
                        onMenu={handleMenu}
                        onDrag={handleDrag}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="empty-results"><Search size={28} /><h2>No photos found</h2><p>Try a different search or library filter.</p><button className="button secondary" onClick={() => { setQuery(''); setFilter('all') }}>Clear filters</button></div>
                )}
                <footer className="library-status"><span>{folder.photos.length ? formatBytes(folder.totalBytes) : 'No supported photos'} in this folder</span><span><kbd>Shift</kbd> + click enters select mode · Esc clears</span></footer>
              </div>
            </>
          )}
        </main>
      </div>

      {selectedPhotos.length > 0 && previewIndex === null && (
        <div className="selection-bar">
          <div className="selection-summary">
            <span className="selection-count">{selectedPhotos.length}</span>
            <div><strong>{selectedPhotos.length === 1 ? selectedPhotos[0].baseName : `${selectedPhotos.length} photos selected`}</strong><span>Click to copy · drag into another app</span></div>
          </div>
          <div className="selection-actions">
            <button className="button file-action jpeg-action" draggable={selectedPhotos.some(photo => photo.jpegPath)} onDragStart={event => handleActionDrag(event, 'jpeg')} onClick={() => void copyPhotos(selectedPhotos, 'jpeg')} disabled={!selectedPhotos.some(photo => photo.jpegPath)} title="Copy JPEG files, or drag them into another application"><FileImage size={16} /><span>JPEG</span><Copy size={13} /></button>
            <button className="button file-action raw-action" draggable={selectedPhotos.some(photo => photo.rawPath)} onDragStart={event => handleActionDrag(event, 'raw')} onClick={() => void copyPhotos(selectedPhotos, 'raw')} disabled={!selectedPhotos.some(photo => photo.rawPath)} title="Copy RAW files, or drag them into another application"><FileBox size={16} /><span>RAW</span><Copy size={13} /></button>
            {selectedPhotos.some(photo => photo.imagePath) && <button className="button file-action image-action" draggable onDragStart={event => handleActionDrag(event, 'original')} onClick={() => void copyPhotos(selectedPhotos, 'original')} title="Copy standalone images, or drag them into another application"><ImageIcon size={16} /><span>Image</span><Copy size={13} /></button>}
            <div className="export-menu-wrap">
              <button className={`button secondary export-button${exportMenu ? ' active' : ''}`} onClick={() => setExportMenu(value => !value)}><Download size={16} /><span>Export</span><ChevronDown size={13} /></button>
              {exportMenu && <div className="export-menu"><button onClick={() => void exportPhotos('jpeg')}><FileImage size={15} />Export JPEG files…</button><button onClick={() => void exportPhotos('raw')}><FileBox size={15} />Export RAW files…</button>{selectedPhotos.some(photo => photo.imagePath) && <button onClick={() => void exportPhotos('original')}><ImageIcon size={15} />Export standalone images…</button>}</div>}
            </div>
            <button className="icon-button clear-selection" title="Clear selection" onClick={() => setSelected(new Set())}><X size={18} /></button>
          </div>
        </div>
      )}

      {previewIndex !== null && photos[previewIndex] && (
        <Preview
          photos={photos}
          index={previewIndex}
          onChange={setPreviewIndex}
          onClose={() => setPreviewIndex(null)}
          onCopy={(targets, format) => void copyPhotos(targets, format)}
          onReveal={photo => void window.pairview.revealFile(photo.jpegPath ?? photo.rawPath ?? photo.imagePath ?? '')}
        />
      )}

      {aboutOpen && <About onClose={() => setAboutOpen(false)} />}

      {dropActive && (
        <div className="drop-overlay">
          <div className="drop-target"><FolderOpen size={30} /><strong>Drop to open</strong><span>Open a folder or preview RAW + JPEG photos</span></div>
        </div>
      )}

      {toast && <div className="toast"><CheckCircle2 size={17} /><span>{toast}</span></div>}
      {error && folder && <div className="error-message floating-error"><span>{error}</span><button onClick={() => setError('')}><X size={14} /></button></div>}
    </div>
  )
}
