import { useEffect, useState } from 'react'
import type { Booth } from '../booth/index.ts'
import type { Input } from '../director/index.ts'
import { BlobOverlay } from './BlobOverlay.tsx'
import { CameraErrorScreen } from './CameraErrorScreen.tsx'
import { Flash } from './Flash.tsx'
import { FrameOverlay } from './FrameOverlay.tsx'
import type { OtherView } from './otherView.ts'
import { PreviewStage } from './PreviewStage.tsx'
import { ShutterButton } from './ShutterButton.tsx'
import { Toolbar } from './Toolbar.tsx'
import { Tray } from './Tray.tsx'
import { useBoothState } from './useBooth.ts'
import { Window } from './Window.tsx'

export interface OtherBoothProps {
  booth: Booth
  view: OtherView
  dispatch: (input: Input) => void
  beforeShutter: (index: number) => Promise<void>
}

const TITLE = 'photo studio.exe'
/** The fade is never faster than this, so it can not read as a strobe. */
const MIN_FADE_MS = 200

/** Steps through the Director's countdown override (data from the view). Returns the glyph to show, or null. */
function useCountdownOverride(override: OtherView['countdownOverride']): number | null {
  const [shown, setShown] = useState<number | null>(null)
  useEffect(() => {
    if (!override || override.values.length === 0) return
    const timers: ReturnType<typeof setTimeout>[] = []
    override.values.forEach((value, i) => {
      timers.push(setTimeout(() => setShown(value), i * override.stepMs))
    })
    timers.push(setTimeout(() => setShown(null), override.values.length * override.stepMs + override.holdLastMs))
    return () => {
      timers.forEach(clearTimeout)
      setShown(null)
    }
  }, [override])
  return shown
}

/** The Sweet Side layout, driven by the Director's view. Shots 1 to 3 are the user's; nothing here fires shot 4. */
export function OtherBooth({ booth, view, dispatch, beforeShutter }: OtherBoothProps) {
  const state = useBoothState(booth)
  const override = useCountdownOverride(view.countdownOverride)
  const [muted, setMuted] = useState(false)

  const back = (
    <button type="button" className="mini-btn" onClick={() => dispatch({ type: 'exit' })}>
      Exit
    </button>
  )

  if (state.phase === 'error' && state.error) {
    return (
      <CameraErrorScreen
        kind={state.error}
        onRetry={() => {
          booth.start().catch(() => {
            /* shown through booth state */
          })
        }}
        onBack={() => dispatch({ type: 'exit' })}
      />
    )
  }

  const shooting = state.phase === 'counting' || state.phase === 'capturing' || state.shots.length > 0
  const cameraOff = !booth.cameraLive && state.shots.length > 0
  const shotNo = String(Math.min(state.shots.length + 1, 4)).padStart(2, '0')
  const glyph = override ?? state.countdown

  const start = () => {
    booth.synth.unlock()
    booth.runSequence({ upTo: 3, beforeShutter }).catch(() => {
      /* ended or interrupted; state already reflects it */
    })
  }

  if (state.phase === 'idle' || state.phase === 'starting') {
    return (
      <main className="stage">
        <Window title={TITLE} headingLevel={1} className="app-window booth-window" actions={back}>
          <p role="status">Starting the camera… (｡•ᴗ•｡)</p>
        </Window>
        <Flash booth={booth} />
      </main>
    )
  }

  return (
    <main className="stage" data-eyes={view.eyes}>
      <Window title={TITLE} headingLevel={1} className="app-window booth-window other-booth" actions={back}>
        <div className="booth-grid">
          <div className="booth-left">
            <div
              className="preview-wrap"
              data-testid="preview-wrap"
              style={{ opacity: view.fade, transition: `opacity ${Math.max(MIN_FADE_MS, view.fadeMs)}ms linear` }}
            >
              <PreviewStage booth={booth} filter={state.filter} />
              <FrameOverlay frame={state.frame} />
              <span className="live">{cameraOff ? 'camera off' : '● LIVE'}</span>
              {glyph !== null && (
                <div className="countdown-overlay" aria-hidden="true">
                  {glyph}
                </div>
              )}
            </div>
            {view.chip && <span className="chip">{view.chip}</span>}
            <p className="shot-counter">SHOT {shotNo} / 04</p>
            <p className={view.promptFiction ? 'prompt fiction' : 'prompt'}>
              {view.prompt} <span className="kaomoji">{view.kaomoji}</span>
            </p>
            {view.progress > 0 && view.progress < 1 && (
              <progress className="fake-progress" value={view.progress} max={1} aria-label="Printing" />
            )}
            <p className="sr-only" role="status" aria-live="polite">
              {glyph ?? ''}
            </p>
          </div>

          <aside className="booth-panel" aria-labelledby="panel-title">
            <h2 id="panel-title" className="panel-title">
              Your photos ♡
            </h2>
            <Tray shots={state.shots} filter={state.filter} />
            <ShutterButton onClick={start} disabled={shooting} />
            <p className="panel-line">
              <button
                type="button"
                className="link-btn"
                aria-pressed={!muted}
                onClick={() => {
                  booth.synth.setMuted(!muted)
                  setMuted(!muted)
                }}
              >
                Sound ♫{muted ? ' off' : ''}
              </button>
              <span aria-hidden="true">·</span>
              <span>Timer 3s</span>
            </p>
          </aside>
        </div>

        <Toolbar
          frame={state.frame}
          filter={state.filter}
          disabled={shooting}
          onFrame={(id) => booth.setFrame(id)}
          onFilter={(id) => booth.setFilter(id)}
        />
        {view.blob && <BlobOverlay step={view.blob.step} of={view.blob.of} />}
      </Window>
      <Flash booth={booth} />
    </main>
  )
}
