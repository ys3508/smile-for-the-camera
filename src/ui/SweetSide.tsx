import { CameraErrorScreen } from './CameraErrorScreen.tsx'
import { Flash } from './Flash.tsx'
import { useState } from 'react'
import { FramePicker } from './FramePicker.tsx'
import { Preview } from './Preview.tsx'
import { StripReveal } from './StripReveal.tsx'
import { Tray } from './Tray.tsx'
import { useBooth, useBoothState } from './useBooth.ts'
import type { Booth } from '../booth/index.ts'

export interface SweetSideProps {
  onExit: () => void
  makeBooth?: () => Booth
}

export function SweetSide({ onExit, makeBooth }: SweetSideProps) {
  const [session, setSession] = useState(0)
  const booth = useBooth(makeBooth, session)
  const state = useBoothState(booth)
  const [muted, setMuted] = useState(false)
  if (!booth) return null

  // Shooting begins at the first countdown and lasts until four shots exist.
  const shooting = state.phase === 'counting' || state.phase === 'capturing' || state.shots.length > 0

  const start = () => {
    booth.synth.unlock() // user gesture: allowed to create or resume audio
    booth.runSequence().catch(() => {
      /* ended or interrupted; state already reflects it */
    })
  }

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

  const header = (
    <header className="topbar">
      <button type="button" onClick={onExit}>
        Back
      </button>
      <h2>The Sweet Side</h2>
      <button
        type="button"
        aria-pressed={muted}
        onClick={() => {
          booth.synth.setMuted(!muted)
          setMuted(!muted)
        }}
      >
        {muted ? 'Sound off' : 'Sound on'}
      </button>
    </header>
  )

  if (state.phase === 'idle' || state.phase === 'starting') {
    return (
      <main className="screen">
        {header}
        <p role="status">Starting the camera…</p>
      </main>
    )
  }

  if (state.phase === 'done') {
    return (
      <main className="screen">
        {header}
        <StripReveal key={session} booth={booth} onRetake={() => setSession((n) => n + 1)} />
        <Tray shots={state.shots} />
      </main>
    )
  }

  return (
    <main className="screen">
      {header}
      <Preview video={booth.video} />
      {shooting ? (
        <>
          <p className="shot-count">Shot {Math.min(state.shots.length + 1, 4)} of 4</p>
          <div className="countdown" aria-hidden="true">
            {state.countdown}
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {state.countdown ?? ''}
          </p>
        </>
      ) : (
        <>
          <FramePicker value={state.frame} onChange={(id) => booth.setFrame(id)} />
          <p>Pick a frame, then start. Four shots, one strip.</p>
          <button type="button" className="primary" onClick={start}>
            Start
          </button>
        </>
      )}
      <Tray shots={state.shots} />
      <Flash booth={booth} />
    </main>
  )
}
