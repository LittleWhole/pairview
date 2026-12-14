import { useEffect, useState } from 'react'
import { CheckCircle2, Download, ExternalLink, Github, LoaderCircle, RefreshCw, X } from 'lucide-react'
import type { UpdateInfo } from '../shared/types'
import iconUrl from '../../resources/icon.svg'

export default function About({ onClose }: { onClose: () => void }) {
  const [version, setVersion] = useState('…')
  const [checking, setChecking] = useState(false)
  const [info, setInfo] = useState<UpdateInfo | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void window.pairview.getVersion().then(setVersion)
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  const check = async () => {
    setChecking(true)
    setError('')
    try {
      const result = await window.pairview.checkForUpdates()
      setInfo(result)
      setVersion(result.currentVersion)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not check for updates.')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="about-overlay" role="dialog" aria-modal="true" aria-label="About Pairview" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="about-card">
        <button className="icon-button about-close" title="Close" onClick={onClose}><X size={18} /></button>
        <img className="about-icon" src={iconUrl} alt="" />
        <h2>Pairview</h2>
        <p>Local photo browsing for RAW + JPEG workflows.</p>
        <span className="version-pill">Version {version}</span>

        {info && (
          <div className={`update-result${info.updateAvailable ? ' available' : ''}`}>
            {info.updateAvailable ? <Download size={17} /> : <CheckCircle2 size={17} />}
            <div>
              <strong>{info.updateAvailable ? `Pairview ${info.latestVersion} is available` : 'You’re up to date'}</strong>
              <span>Latest release: {info.latestVersion}</span>
            </div>
          </div>
        )}
        {error && <div className="update-error">{error}</div>}

        <div className="about-actions">
          <button className="button primary" onClick={() => void check()} disabled={checking}>
            {checking ? <LoaderCircle size={15} className="spin" /> : <RefreshCw size={15} />}
            {checking ? 'Checking…' : 'Check for updates'}
          </button>
          {info?.updateAvailable && <button className="button secondary" onClick={() => void window.pairview.openExternal(info.releaseUrl)}><Download size={15} />View release</button>}
        </div>
        <button className="about-github" onClick={() => void window.pairview.openExternal('https://github.com/LittleWhole/pairview')}><Github size={15} />LittleWhole/pairview<ExternalLink size={13} /></button>
        <div className="about-note">Update checks are manual. No automatic downloads.</div>
      </section>
    </div>
  )
}
