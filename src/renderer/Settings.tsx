import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

export const MAX_ZOOM = 10
const MIN_FACTOR = 1.1
const defaults = { clickFactor: 2.5, repeatZoom: false }
export type PreviewSettings = typeof defaults

export function loadSettings(): PreviewSettings {
  const factor = Number(localStorage.getItem('clickFactor'))
  return {
    clickFactor: factor >= MIN_FACTOR && factor <= MAX_ZOOM ? factor : defaults.clickFactor,
    repeatZoom: localStorage.getItem('repeatZoom') === 'true'
  }
}

interface SettingsProps {
  settings: PreviewSettings
  onClose: (settings: PreviewSettings) => void
}

export default function Settings({ settings: initial, onClose }: SettingsProps) {
  const [settings, update] = useState(initial)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  const save = () => {
    if (settings.clickFactor !== initial.clickFactor) localStorage.setItem('clickFactor', String(settings.clickFactor))
    if (settings.repeatZoom !== initial.repeatZoom) localStorage.setItem('repeatZoom', String(settings.repeatZoom))
    onClose(settings)
  }

  return (
    <dialog className="settings-dialog" ref={dialog} aria-labelledby="settings-title" closedby="any" onClose={save}>
      <form method="dialog">
        <header>
          <h2 id="settings-title">Preview settings</h2>
          <button className="icon-button" aria-label="Close settings"><X size={18} /></button>
        </header>
        <label htmlFor="click-factor">
          Zoom per click
          <output htmlFor="click-factor">{settings.clickFactor.toFixed(1)}×</output>
        </label>
        <input id="click-factor" type="range" min={MIN_FACTOR} max={MAX_ZOOM} step="0.1"
          value={settings.clickFactor} aria-valuetext={`${settings.clickFactor} times`}
          onChange={event => update({ ...settings, clickFactor: event.target.valueAsNumber })} />
        <label>
          Keep zooming on each click
          <input type="checkbox" checked={settings.repeatZoom} aria-describedby="repeat-hint"
            onChange={event => update({ ...settings, repeatZoom: event.target.checked })} />
        </label>
        <p id="repeat-hint">{settings.repeatZoom
          ? `Each click multiplies the current zoom. Click again at ${MAX_ZOOM * 100}% to fit the photo.`
          : 'Click once to zoom in. Click again to fit the photo.'}</p>
        <footer>
          <button type="button" className="button secondary" onClick={() => update(defaults)}>Restore defaults</button>
          <button className="button primary">Done</button>
        </footer>
      </form>
    </dialog>
  )
}
