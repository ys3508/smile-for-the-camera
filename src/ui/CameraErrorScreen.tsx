import type { CameraErrorKind } from '../booth/index.ts'
import { BackButton } from './BackButton.tsx'
import { Window } from './Window.tsx'

const COPY: Record<CameraErrorKind, { title: string; body: string; canRetry: boolean }> = {
  denied: {
    title: 'The camera is turned off for this page',
    body: 'To take photos, allow camera access for this site in your browser settings, then try again. Nothing leaves your device.',
    canRetry: true,
  },
  'no-device': {
    title: 'We cannot find a camera',
    body: 'Connect a camera, or open this page on a device that has one. Then come back and try again.',
    canRetry: true,
  },
  failed: {
    title: 'The camera did not start',
    body: 'Another app may be using it. Close other apps that use the camera, then try again.',
    canRetry: true,
  },
}

export interface CameraErrorScreenProps {
  kind: CameraErrorKind
  onRetry: () => void
  onBack: () => void
  /** Names where onBack goes. */
  backLabel?: string
}

/** A plain in-page screen. It never uses alert()/confirm() or imitates a browser or OS dialog. */
export function CameraErrorScreen({ kind, onRetry, onBack, backLabel = 'Home' }: CameraErrorScreenProps) {
  const c = COPY[kind]
  return (
    <main className="stage" aria-labelledby="camera-error-title">
      <Window title="oops.txt" className="w-error">
        <h1 id="camera-error-title" className="t-display">
          {c.title}
        </h1>
        <p className="kaomoji">(｡•́︿•̀｡)</p>
        <p>{c.body}</p>
        <div className="row window-action-row">
          <BackButton label={backLabel} onClick={onBack} />
          {c.canRetry && (
            <button type="button" className="primary" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      </Window>
    </main>
  )
}
