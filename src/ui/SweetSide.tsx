import { useState } from 'react'
import type { ReactNode } from 'react'
import { CameraErrorScreen } from './CameraErrorScreen.tsx'
import { Flash } from './Flash.tsx'
import { FrameOverlay } from './FrameOverlay.tsx'
import { PreviewStage } from './PreviewStage.tsx'
import { ResultScreen } from './ResultScreen.tsx'
import { ShutterButton } from './ShutterButton.tsx'
import { Bow, Heart, PinkPumpkin, SheetGhost, Star } from './Stickers.tsx'
import { Toolbar } from './Toolbar.tsx'
import { Tray } from './Tray.tsx'
import { useBooth, useBoothState } from './useBooth.ts'
import { Window } from './Window.tsx'
import type { Booth } from '../booth/index.ts'

export interface SweetSideProps {
  onExit: () => void
  makeBooth?: () => Booth
}

const TITLE = '♥ THE SWEET SIDE — photo studio.exe'

export function SweetSide({ onExit, makeBooth }: SweetSideProps) {
  const [session, setSession] = useState(0)
  const booth = useBooth(makeBooth, session)
  const state = useBoothState(booth)
  const [muted, setMuted] = useState(false)
  if (!booth) return null

  if (state.phase === 'error' && state.error) {
    return (
      <CameraErrorScreen
        kind={state.error}
        onRetry={() => {
          booth.start().catch(() => {
            /* shown through booth state */
          })
        }}
        onBack={onExit}
      />
    )
  }

  // Shooting begins at the first countdown and lasts until four shots exist.
  const shooting = state.phase === 'counting' || state.phase === 'capturing' || state.shots.length > 0

  const start = () => {
    booth.synth.unlock() // user gesture: allowed to create or resume audio
    booth.runSequence().catch(() => {
      /* ended or interrupted; state already reflects it */
    })
  }

  const back = (
    <button type="button" className="mini-btn" onClick={onExit}>
      Back
    </button>
  )

  const shell = (title: string, children: ReactNode, level: 1 | 2 = 1) => (
    <main className="stage">
      <Window title={title} headingLevel={level} className="app-window booth-window" actions={back}>
        {children}
      </Window>
      <Flash booth={booth} />
    </main>
  )

  if (state.phase === 'idle' || state.phase === 'starting') {
    return shell(TITLE, <p role="status">Starting the camera… (｡•ᴗ•｡)</p>)
  }

  if (state.phase === 'done') {
    return (
      <ResultScreen
        key={session}
        booth={booth}
        state={state}
        onTakeAnother={() => setSession((n) => n + 1)}
        onHome={onExit}
      />
    )
  }

  const shotNo = String(Math.min(state.shots.length + 1, 4)).padStart(2, '0')

  return shell(
    TITLE,
    <>
      <div className="booth-grid">
        <div className="booth-left">
          <div className="preview-wrap">
            <PreviewStage booth={booth} filter={state.filter} />
            <FrameOverlay frame={state.frame} />
            <span className="live">● LIVE</span>
            {state.countdown !== null && (
              <div className="countdown-overlay" aria-hidden="true">
                {state.countdown}
              </div>
            )}
          </div>
          <p className="shot-counter">SHOT {shotNo} / 04</p>
          <p className="prompt">smile for the camera (&gt;ᴗ&lt;)</p>
          <p className="sr-only" role="status" aria-live="polite">
            {state.countdown ?? ''}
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
      <Bow className="s-bow-b" />
      <Heart className="s-heart-b" />
      <Star className="s-star-b" />
      <SheetGhost className="s-ghost-b" />
      <PinkPumpkin className="s-pumpkin-b" />
    </>,
  )
}
