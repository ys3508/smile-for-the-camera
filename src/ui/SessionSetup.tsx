import { useState } from 'react'
import type { PhotoLayout } from '../booth/index.ts'
import type { HorrorIntensity } from './horrorSession.ts'
import { BackButton } from './BackButton.tsx'
import { Window } from './Window.tsx'
import { validateUpload } from './uploadValidation.ts'
import { WORLD_CONFIG, type ThemeId } from './worldConfig.ts'

export type PhotoSource = 'camera' | 'upload'
export interface SessionChoice {
  layout: PhotoLayout
  source: PhotoSource
  timerMs: 1500 | 3000 | 4500
  horrorIntensity?: HorrorIntensity
  files?: readonly File[]
}

export function SessionSetup({
  theme,
  onContinue,
  onBack,
}: {
  theme: ThemeId
  onContinue: (choice: SessionChoice) => void
  onBack: () => void
}) {
  const config = WORLD_CONFIG[theme]
  const [layout, setLayout] = useState<PhotoLayout>('strip')
  const [source, setSource] = useState<PhotoSource>('camera')
  const [timerMs, setTimerMs] = useState<SessionChoice['timerMs']>(3000)
  const [horrorIntensity, setHorrorIntensity] = useState<HorrorIntensity>('gentle')
  const [files, setFiles] = useState<readonly File[]>([])
  const [error, setError] = useState<string | null>(null)
  const chooseFiles = (next: FileList | null) => {
    const selected = Array.from(next ?? [])
    setFiles(selected)
    setError(selected.length ? validateUpload(selected) : null)
  }
  return (
    <main className={`stage session-setup-stage theme-${theme} ${config.horror ? 'other-setup' : ''}`}>
      <Window
        variant="device"
        title={`${config.shortTitle} · session setup.exe`}
        headingLevel={1}
        className="app-window setup-window"
      >
        <div className="setup-content">
          <header>
            <p className="eyebrow">Before the camera</p>
            <h1>Make your little photo memory</h1>
            <p>Choose a layout and photo source, then continue to the camera.</p>
          </header>
          <fieldset className="setup-group">
            <legend>1 · Choose a layout</legend>
            <div className="setup-choice-row">
              <button type="button" aria-pressed={layout === 'strip'} onClick={() => setLayout('strip')}>
                <span className="layout-icon strip-icon" aria-hidden="true"><i /><i /><i /><i /></span>
                <strong>Classic Strip</strong><small>four photos, one dreamy ribbon</small>
              </button>
              <button
                type="button"
                aria-pressed={layout === 'grid'}
                onClick={() => setLayout('grid')}
              >
                <span className="layout-icon grid-icon" aria-hidden="true"><i /><i /><i /><i /></span>
                <strong>Photo Grid</strong>
                <small>a square 2 × 2 keepsake</small>
              </button>
            </div>
          </fieldset>
          <fieldset className="setup-group">
            <legend>2 · Choose a photo source</legend>
            <div className="setup-choice-row source-row">
              <button type="button" aria-pressed={source === 'camera'} onClick={() => { setSource('camera'); setError(null) }}>
                <span aria-hidden="true">◉</span><strong>Take Photos</strong><small>use this device’s camera</small>
              </button>
              <button type="button" aria-pressed={source === 'upload'} onClick={() => setSource('upload')}>
                <span aria-hidden="true">↥</span><strong>Upload Photos</strong><small>four JPEG, PNG, or WebP files</small>
              </button>
            </div>
            {source === 'upload' && (
              <label className="upload-drop">
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => chooseFiles(e.currentTarget.files)} />
                <span>{files.length ? `${files.length} photo${files.length === 1 ? '' : 's'} selected` : 'Choose four photos'}</span>
                <small>Images stay on this device unless you explicitly use Together, Apart.</small>
              </label>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
          </fieldset>
          <fieldset className="setup-group">
            <legend>3 · Choose a timer</legend>
            <div className="setup-choice-row timer-choice-row">
              {([1500, 3000, 4500] as const).map((value) => (
                <button key={value} type="button" aria-pressed={timerMs === value} onClick={() => setTimerMs(value)}>
                  <strong>{value / 1000}s</strong>
                </button>
              ))}
            </div>
          </fieldset>
          {config.horror && source === 'camera' && (
            <aside className="horror-consent-note" aria-label="The Other Side notice">
              <strong>A little warning from the other side ◇</strong>
              <p>This session includes unexpected visual effects, one short sound, and four automatic photographs. Press Esc or Exit at any time.</p>
              <div className="horror-intensity-choice" role="radiogroup" aria-label="Horror intensity">
                <button type="button" role="radio" aria-checked={horrorIntensity === 'gentle'} onClick={() => setHorrorIntensity('gentle')}>
                  Gentle <small>clear, a little farther</small>
                </button>
                <button type="button" role="radio" aria-checked={horrorIntensity === 'full'} onClick={() => setHorrorIntensity('full')}>
                  Full <small>faster, closer</small>
                </button>
              </div>
            </aside>
          )}
          <div className="setup-actions">
            <BackButton label="Home" onClick={onBack} />
            <button
              type="button"
              className="primary"
              aria-label={source === 'camera' ? 'Open camera' : 'Review my photos'}
              disabled={source === 'upload' && (files.length !== 4 || Boolean(validateUpload(files)))}
              onClick={() => {
                const issue = source === 'upload' ? validateUpload(files) : null
                if (issue) return setError(issue)
                onContinue({ layout, source, timerMs, files: source === 'upload' ? files : undefined, horrorIntensity: config.horror ? horrorIntensity : undefined })
              }}
            >
              {source === 'camera' ? 'Continue to camera' : 'Continue to review'}
            </button>
          </div>
        </div>
      </Window>
    </main>
  )
}
