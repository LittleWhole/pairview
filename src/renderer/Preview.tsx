import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type WheelEvent } from 'react'
import { Check, ChevronLeft, ChevronRight, Copy, FileImage, FileBox, Folder, Info, LoaderCircle, Minus, Plus, Settings, X } from 'lucide-react'
import { formatBytes } from '../shared/photos'
import type { Photo, PhotoFormat, PhotoMetadata } from '../shared/types'
import { formatLabel, instantUrl, previewUrl } from './PhotoCard'
import { MAX_ZOOM, type PreviewSettings } from './Settings'

const FIT = { scale: 1, x: 0, y: 0 }
const ZOOM_STEP = 1.5

function zoomBy(current: typeof FIT, factor: number, x = 0, y = 0) {
  const scale = Math.min(MAX_ZOOM, current.scale * factor)
  if (scale <= 1) return FIT
  if (scale === current.scale) return current
  // Scale the translated image around a point relative to the stage center.
  const ratio = scale / current.scale
  return { scale, x: x + (current.x - x) * ratio, y: y + (current.y - y) * ratio }
}

function showCopyMenu(event: MouseEvent, photo: Photo) {
  event.preventDefault()
  window.pairview.showPhotoMenu(photo.id, 'preview')
}

interface PreviewProps {
  photos: Photo[]
  index: number
  settings: PreviewSettings
  onSettings: () => void
  onChange: (index: number) => void
  onClose: () => void
  onCopy: (photos: Photo[], format: PhotoFormat) => void
  onReveal: (photo: Photo) => void
}

function MetadataRow({ label, value }: { label: string; value?: string | number }) {
  if (value === undefined || value === '') return null
  return <div className="metadata-row"><span>{label}</span><strong>{value}</strong></div>
}

function capturedDate(value: string | undefined, fallback: number): string {
  if (value) {
    const normalized = value.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3').replace(' ', 'T')
    const date = new Date(normalized)
    if (!Number.isNaN(date.getTime())) return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
  }
  return fallback ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(fallback) : 'Reading file details…'
}

export default function Preview({ photos, index, settings, onSettings, onChange, onClose, onCopy, onReveal }: PreviewProps) {
  const photo = photos[index]
  const [loaded, setLoaded] = useState(false)
  const [instantDraftLoaded, setInstantDraftLoaded] = useState(false)
  const [workingDraftLoaded, setWorkingDraftLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [metadata, setMetadata] = useState<PhotoMetadata | null>(null)
  const [zoom, setZoom] = useState(FIT)
  const { scale } = zoom
  const [dragging, setDragging] = useState(false)
  const [showInfo, setShowInfo] = useState(true)
  const filmstrip = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const draftLoaded = instantDraftLoaded || workingDraftLoaded
  const clickResets = scale >= MAX_ZOOM || (scale > 1 && !settings.repeatZoom)

  const stepZoom = useCallback((direction: 'in' | 'out') => {
    if (document.querySelector('dialog:modal')) return
    setZoom(current => zoomBy(current, direction === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP))
  }, [])

  useEffect(() => window.pairview.onPreviewZoom(stepZoom), [stepZoom])

  useEffect(() => {
    setLoaded(false)
    setInstantDraftLoaded(false)
    setWorkingDraftLoaded(false)
    setFailed(false)
    setMetadata(null)
    setZoom(FIT)
    setDragging(false)
    drag.current = null
    suppressClick.current = false
    const element = filmstrip.current?.querySelector<HTMLElement>('[data-current="true"]')
    element?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })

    let current = true
    const source = photo?.jpegPath ?? photo?.rawPath ?? photo?.imagePath
    if (source) {
      void window.pairview.getPhotoMetadata(source).then(result => {
        if (current) setMetadata(result)
      }).catch(() => undefined)
    }
    return () => {
      current = false
    }
  }, [photo?.id])

  if (!photo) return null

  const handleImageClick = (event: MouseEvent<HTMLImageElement>) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    if (clickResets) {
      setZoom(FIT)
      return
    }
    const stage = event.currentTarget.parentElement!.getBoundingClientRect()
    const x = event.clientX - stage.left - stage.width / 2
    const y = event.clientY - stage.top - stage.height / 2
    setZoom(zoomBy(zoom, settings.clickFactor, x, y))
  }

  const pointerDown = (event: PointerEvent<HTMLImageElement>) => {
    if (scale <= 1 || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, panX: zoom.x, panY: zoom.y, moved: false }
    suppressClick.current = false
    setDragging(true)
  }

  const pointerMove = (event: PointerEvent<HTMLImageElement>) => {
    const start = drag.current
    if (!start) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (!start.moved && Math.abs(deltaX) + Math.abs(deltaY) <= 3) return
    start.moved = true
    setZoom({ scale, x: start.panX + deltaX, y: start.panY + deltaY })
  }

  const pointerUp = (event: PointerEvent<HTMLImageElement>) => {
    if (!drag.current) return
    suppressClick.current = drag.current.moved
    drag.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  const wheel = (event: WheelEvent<HTMLDivElement>) => {
    if (scale <= 1) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1
    let deltaX = event.deltaX
    let deltaY = event.deltaY
    if (event.shiftKey && deltaX === 0) {
      deltaX = deltaY
      deltaY = 0
    }
    setZoom(current => ({ scale: current.scale, x: current.x - deltaX * unit, y: current.y - deltaY * unit }))
  }

  const filmstripWheel = (event: WheelEvent<HTMLDivElement>) => {
    const strip = filmstrip.current
    if (!strip) return
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    if (!delta) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1
    strip.scrollLeft += delta * unit
  }

  const dimensions = metadata?.width && metadata.height
    ? `${metadata.width} × ${metadata.height}${metadata.megapixels ? ` · ${metadata.megapixels.toFixed(1)} MP` : ''}`
    : undefined

  return (
    <div className="preview-overlay" role="dialog" aria-modal="true" aria-label={`Preview ${photo.name}`} onMouseDown={event => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <header className="preview-header">
        <div className="preview-title">
          <span className="preview-counter">{index + 1} / {photos.length}</span>
          <strong>{photo.baseName}</strong>
          <span className={`format-badge ${photo.kind}`}>{formatLabel(photo)}</span>
        </div>
        <div className="preview-actions">
          <button className="button secondary" disabled={!photo.jpegPath} onClick={() => onCopy([photo], 'jpeg')}><Copy size={15} /> JPEG</button>
          <button className="button secondary" disabled={!photo.rawPath} onClick={() => onCopy([photo], 'raw')}><Copy size={15} /> RAW</button>
          {photo.imagePath && <button className="button secondary" onClick={() => onCopy([photo], 'original')}><Copy size={15} /> Image</button>}
          <span className="toolbar-divider" />
          <button className="icon-button" title="Preview settings" onClick={onSettings}><Settings size={18} /></button>
          <button className={`icon-button${showInfo ? ' active' : ''}`} title="Photo information" onClick={() => setShowInfo(value => !value)}><Info size={19} /></button>
          <button className="icon-button" title="Close preview (Esc)" onClick={onClose}><X size={21} /></button>
        </div>
      </header>

      <div className={`preview-body${showInfo ? ' with-info' : ''}`}>
        <button className="preview-nav previous" title="Previous photo" disabled={index === 0} onClick={() => onChange(index - 1)}><ChevronLeft size={28} /></button>
        <div className={`preview-stage${scale > 1 ? ' zoomed' : ''}${dragging ? ' dragging' : ''}`} onWheel={wheel} onContextMenu={event => showCopyMenu(event, photo)}>
          {!loaded && !failed && !draftLoaded && <LoaderCircle className="preview-loader spin" size={28} />}
          {!loaded && !failed && !workingDraftLoaded && (
            <img className="preview-draft" src={instantUrl(photo)} alt="" draggable={false} onLoad={() => setInstantDraftLoaded(true)} />
          )}
          {!loaded && !failed && (
            <img className="preview-draft" src={previewUrl(photo, 560)} alt="" draggable={false} onLoad={() => setWorkingDraftLoaded(true)} />
          )}
          {failed ? (
            <div className="preview-failed"><FileImage size={40} /><h3>Preview unavailable</h3><p>This RAW file has no readable embedded JPEG.</p></div>
          ) : (
            <img
              key={photo.id}
              className={`preview-image${loaded ? ' loaded' : ''}`}
              src={previewUrl(photo, 2200)}
              alt={photo.name}
              title={clickResets ? 'Click to fit · drag or scroll to pan' : `Click to zoom ${settings.clickFactor}× at this point`}
              style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${scale})` }}
              draggable={false}
              onClick={handleImageClick}
              onPointerDown={pointerDown}
              onPointerMove={pointerMove}
              onPointerUp={pointerUp}
              onPointerCancel={() => {
                drag.current = null
                setDragging(false)
              }}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
            />
          )}
          <div className="zoom-controls">
            <button className="icon-button" title="Zoom out" disabled={scale <= 1} onClick={() => stepZoom('out')}><Minus size={17} /></button>
            <span>{Math.round(scale * 100)}%</span>
            <button className="icon-button" title="Zoom in" disabled={scale >= MAX_ZOOM} onClick={() => stepZoom('in')}><Plus size={17} /></button>
          </div>
        </div>
        <button className="preview-nav next" title="Next photo" disabled={index === photos.length - 1} onClick={() => onChange(index + 1)}><ChevronRight size={28} /></button>

        {showInfo && (
          <aside className="preview-info">
            <div className="info-heading">Photo details</div>
            <h2>{photo.baseName}</h2>
            <p className="info-date">{capturedDate(metadata?.capturedAt, photo.modifiedAt)}</p>
            {(metadata || photo.modifiedAt > 0) && (
              <div className="info-section metadata-section">
                <span className="info-label">Capture</span>
                <MetadataRow label="Dimensions" value={dimensions} />
                <MetadataRow label="Camera" value={metadata?.camera} />
                <MetadataRow label="Lens" value={metadata?.lens} />
                <MetadataRow label="ISO" value={metadata?.iso} />
                <MetadataRow label="Aperture" value={metadata?.aperture ? `f/${metadata.aperture}` : undefined} />
                <MetadataRow label="Shutter" value={metadata?.shutterSpeed} />
                <MetadataRow label="Focal length" value={metadata?.focalLength} />
              </div>
            )}
            <div className="info-section">
              <span className="info-label">Source files</span>
              {photo.kind === 'image' ? (
                <div className="source-file">
                  <span className="source-icon jpeg"><FileImage size={17} /></span>
                  <div><strong>{photo.imageExtension}</strong><span>{formatBytes(photo.imageBytes)}</span></div>
                  <Check size={15} />
                </div>
              ) : (
                <>
                  <div className={`source-file${!photo.jpegPath ? ' missing' : ''}`}>
                    <span className="source-icon jpeg"><FileImage size={17} /></span>
                    <div><strong>JPEG</strong><span>{photo.jpegPath ? formatBytes(photo.jpegBytes) : 'Not in this folder'}</span></div>
                    {photo.jpegPath && <Check size={15} />}
                  </div>
                  <div className={`source-file${!photo.rawPath ? ' missing' : ''}`}>
                    <span className="source-icon raw"><FileBox size={17} /></span>
                    <div><strong>{photo.rawExtension ?? 'RAW'}</strong><span>{photo.rawPath ? formatBytes(photo.rawBytes) : 'Not in this folder'}</span></div>
                    {photo.rawPath && <Check size={15} />}
                  </div>
                </>
              )}
            </div>
            <div className="info-section storage-section">
              <span className="info-label">{photo.kind === 'image' ? 'File size' : 'Combined size'}</span>
              <strong>{formatBytes((photo.jpegBytes ?? 0) + (photo.rawBytes ?? 0) + (photo.imageBytes ?? 0))}</strong>
            </div>
            <button className="button secondary full-width" onClick={() => onReveal(photo)}><Folder size={15} /> Show in file manager</button>
            <div className="info-tip">
              {settings.repeatZoom ? `Click to zoom up to ${MAX_ZOOM * 100}%, then click again to fit.` : 'Click to zoom in or return to fit view.'} Drag or scroll to pan. Right-click to copy.
            </div>
          </aside>
        )}
      </div>

      <div className="filmstrip" ref={filmstrip} onWheel={filmstripWheel}>
        {photos.map((item, itemIndex) => (
          <button
            key={item.id}
            data-current={itemIndex === index}
            className={`filmstrip-item${itemIndex === index ? ' current' : ''}`}
            onClick={() => onChange(itemIndex)}
            onContextMenu={event => showCopyMenu(event, item)}
            title={item.baseName}
          >
            <img src={instantUrl(item)} alt="" loading="lazy" draggable={false} />
          </button>
        ))}
      </div>
    </div>
  )
}
