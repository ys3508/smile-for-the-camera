import { useState } from 'react'
import type { PhotoLayout } from '../booth/index.ts'
import { Window } from './Window.tsx'
import { validateUpload } from './uploadValidation.ts'

export type PhotoSource = 'camera' | 'upload'
export interface SessionChoice {
  layout: PhotoLayout
  source: PhotoSource
  files?: readonly File[]
}

export function SessionSetup({
  world,
  onContinue,
  onBack,
}: {
  world: 'sweet' | 'other'
  onContinue: (choice: SessionChoice) => void
  onBack: () => void
}) {
  const [layout, setLayout] = useState<PhotoLayout>('strip')
  const [source, setSource] = useState<PhotoSource>('camera')
  const [files, setFiles] = useState<readonly File[]>([])
  const [error, setError] = useState<string | null>(null)
  const chooseFiles = (next: FileList | null) => {
    const selected = Array.from(next ?? [])
    setFiles(selected)
    setError(selected.length ? validateUpload(selected) : null)
  }
  return (
    <main className={`stage session-setup-stage ${world === 'other' ? 'other-setup' : ''}`}>
      <Window
        variant="device"
        title={`${world === 'sweet' ? '♡ sweet' : '◇ other'} session setup.exe`}
        headingLevel={1}
        className="app-window setup-window"
      >
        <div className="setup-content">
          <header>
            <p className="eyebrow">Before the camera</p>
            <h1>Make your little photo memory</h1>
            <p>Choose the shape first, then decide whether to take new photos or bring four you already love.</p>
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
                disabled={world === 'other' && source === 'camera'}
                onClick={() => setLayout('grid')}
              >
                <span className="layout-icon grid-icon" aria-hidden="true"><i /><i /><i /><i /></span>
                <strong>Photo Grid</strong>
                <small>{world === 'other' && source === 'camera' ? 'available with Upload Photos here' : 'a square 2 × 2 keepsake'}</small>
              </button>
            </div>
          </fieldset>
          <fieldset className="setup-group">
            <legend>2 · Choose a photo source</legend>
            <div className="setup-choice-row source-row">
              <button type="button" aria-pressed={source === 'camera'} onClick={() => { setSource('camera'); if (world === 'other') setLayout('strip'); setError(null) }}>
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
          <div className="setup-actions">
            <button type="button" onClick={onBack}>Back home</button>
            <button
              type="button"
              className="primary"
              disabled={source === 'upload' && (files.length !== 4 || Boolean(validateUpload(files)))}
              onClick={() => {
                const issue = source === 'upload' ? validateUpload(files) : null
                if (issue) return setError(issue)
                onContinue({ layout, source, files: source === 'upload' ? files : undefined })
              }}
            >
              {source === 'camera' ? 'Open camera' : 'Review my photos'}
            </button>
          </div>
        </div>
      </Window>
    </main>
  )
}
