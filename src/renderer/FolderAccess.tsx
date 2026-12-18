import { useEffect, useRef, useState } from 'react'
import { FolderX, LoaderCircle } from 'lucide-react'
import type { OpenFailure } from '../shared/types'

export function useFolderAccess(recent: string[], path: string | undefined, identity: string | undefined) {
  const [unavailable, setUnavailable] = useState<string[]>([])
  const [failure, setFailure] = useState<OpenFailure | null>(null)

  useEffect(() => {
    if (failure) return
    const others = recent.filter(item => item !== path)
    if (!path && !others.length) return
    let cancelled = false
    let checkingActive = false
    let checkingRecent = false

    const checkActive = async () => {
      if (!path || checkingActive || document.hidden) return
      checkingActive = true
      const issue = await window.pairview.checkFolder(path, identity)
      checkingActive = false
      if (!cancelled && issue) setFailure(issue)
    }
    const checkRecent = async () => {
      if (checkingRecent || document.hidden) return
      checkingRecent = true
      const results = await Promise.all(others.map(item => window.pairview.checkFolder(item)))
      checkingRecent = false
      if (cancelled) return
      const missing = results.flatMap(result => result ? [result.path] : [])
      setUnavailable(previous => previous.length === missing.length && previous.every((item, i) => item === missing[i])
        ? previous : missing)
    }

    const refresh = () => {
      void checkActive()
      void checkRecent()
    }
    refresh()
    const activeTimer = path ? window.setInterval(checkActive, 3000) : undefined
    const recentTimer = others.length ? window.setInterval(checkRecent, 15000) : undefined
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      cancelled = true
      clearInterval(activeTimer)
      clearInterval(recentTimer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [recent, path, identity, failure])

  return { unavailable, failure, setFailure }
}

const guidance = {
  missing: 'This location may have moved or its drive may be disconnected. Reconnect the drive or choose a different folder.',
  permission: 'Pairview doesn’t have permission to read this location. Check the file permissions or your system privacy settings.',
  changed: 'A different folder is now at this location. Reconnect the original drive or reopen the folder to load its current contents.',
  unavailable: 'Pairview can’t read this location. Check that the drive or network is connected, then try again.',
  unsupported: 'Choose a supported image file or a folder of photos.'
}

interface FolderAccessProps {
  failure: OpenFailure
  active: boolean
  loading: boolean
  onDismiss: () => void
  onRetry: () => void
  onChoose: () => void
}

export default function FolderAccess({ failure, active, loading, onDismiss, onRetry, onChoose }: FolderAccessProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  const title = failure.reason === 'unsupported' ? 'Unsupported image'
    : failure.reason === 'permission' ? 'Access denied'
    : failure.reason === 'changed' ? 'Folder changed'
    : failure.target === 'folder' ? 'Folder unavailable' : 'Location unavailable'

  return (
    <dialog ref={dialog} className="folder-dialog" aria-labelledby="folder-title" aria-describedby="folder-message"
      onCancel={event => {
        event.preventDefault()
        if (!loading) onDismiss()
      }}>
      <h2 id="folder-title"><FolderX size={20} />{title}</h2>
      {failure.path && <div className="folder-location">{failure.path}</div>}
      <p id="folder-message">{guidance[failure.reason]}</p>
      <footer>
        <button className="button secondary" disabled={loading} onClick={onDismiss}>{active ? 'Close folder' : 'Dismiss'}</button>
        <button className="button secondary" disabled={loading} onClick={onChoose}>Choose folder…</button>
        {failure.reason !== 'unsupported' && (
          <button className="button primary" disabled={loading} onClick={onRetry}>
            {loading && <LoaderCircle className="spin" size={14} />}
            {failure.reason === 'changed' ? 'Reopen folder' : 'Try again'}
          </button>
        )}
      </footer>
    </dialog>
  )
}
