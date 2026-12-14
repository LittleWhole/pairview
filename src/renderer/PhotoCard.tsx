import { useState, type DragEvent, type MouseEvent } from 'react'
import { Check, FileImage, ImageOff } from 'lucide-react'
import type { Photo, PhotoFormat } from '../shared/types'

interface PhotoCardProps {
  photo: Photo
  selected: boolean
  active: boolean
  format: PhotoFormat
  onClick: (event: MouseEvent, photo: Photo) => void
  onOpen: (photo: Photo) => void
  onMenu: (photo: Photo) => void
  onDrag: (event: DragEvent, photo: Photo) => void
}

function sourceFor(photo: Photo): { path: string; raw: number } {
  const raw = !photo.jpegPath && !photo.imagePath && Boolean(photo.rawPath)
  return { path: photo.jpegPath ?? photo.rawPath ?? photo.imagePath ?? '', raw: raw ? 1 : 0 }
}

export function previewUrl(photo: Photo, width: number): string {
  const source = sourceFor(photo)
  if (!source.path) return ''
  return `pairview://preview/?path=${encodeURIComponent(source.path)}&width=${width}&raw=${source.raw}`
}

export function instantUrl(photo: Photo): string {
  const source = sourceFor(photo)
  if (!source.path) return ''
  return `pairview://instant/?path=${encodeURIComponent(source.path)}&raw=${source.raw}`
}

export function formatLabel(photo: Photo): string {
  if (photo.kind === 'pair') return `JPEG + ${photo.rawExtension}`
  if (photo.kind === 'image') return photo.imageExtension ?? 'IMAGE'
  return photo.kind === 'raw' ? photo.rawExtension ?? 'RAW' : 'JPEG'
}

export default function PhotoCard({ photo, selected, active, onClick, onOpen, onMenu, onDrag }: PhotoCardProps) {
  const [instantLoaded, setInstantLoaded] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const showFailure = failed && !instantLoaded

  return (
    <article
      className={`photo-card${selected ? ' selected' : ''}${active ? ' active' : ''}`}
      data-photo-id={photo.id}
      draggable
      onDragStart={event => onDrag(event, photo)}
      onClick={event => onClick(event, photo)}
      onDoubleClick={() => onOpen(photo)}
      onContextMenu={event => {
        event.preventDefault()
        onMenu(photo)
      }}
      aria-selected={selected}
      aria-label={`${photo.baseName}, ${formatLabel(photo)}`}
    >
      <div className="photo-image-wrap">
        {!loaded && !instantLoaded && !failed && <div className="image-skeleton" />}
        {!loaded && !showFailure && (
          <img
            className={`photo-instant${instantLoaded ? ' loaded' : ''}`}
            src={instantUrl(photo)}
            alt=""
            loading="lazy"
            decoding="async"
            fetchPriority="high"
            draggable={false}
            onLoad={() => setInstantLoaded(true)}
          />
        )}
        {showFailure ? (
          <div className="preview-unavailable">
            <ImageOff size={24} strokeWidth={1.5} />
            <span>No embedded preview</span>
          </div>
        ) : (
          <img
            className={`photo-image${loaded ? ' loaded' : ''}`}
            src={previewUrl(photo, 480)}
            alt={photo.baseName}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        )}
        <span className={`format-badge ${photo.kind}`}>
          {formatLabel(photo)}
        </span>
        <span className="selection-check"><Check size={14} strokeWidth={3} /></span>
      </div>
      <div className="photo-caption">
        <div className="photo-name" title={photo.name}>{photo.baseName}</div>
        {photo.kind === 'pair' ? (
          <span className="caption-icon pair-icons" aria-hidden="true"><FileImage size={12} /><FileImage size={12} /></span>
        ) : (
          <FileImage size={14} className="caption-icon" />
        )}
      </div>
    </article>
  )
}
