import { useState } from 'react'
import type { ReactNode } from 'react'
import { CameraErrorScreen } from './CameraErrorScreen.tsx'
import { Flash } from './Flash.tsx'
import { FramePicker } from './FramePicker.tsx'
import { Preview } from './Preview.tsx'
import { StripReveal } from './StripReveal.tsx'
import { Bow, Heart, Star } from './Stickers.tsx'
import { Tray } from './Tray.tsx'
import { useBooth, useBoothState } from './useBooth.ts'
import { AddressBar, Connector, Window } from './Window.tsx'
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

  const shell = (children: ReactNode) => (
    <main className="desk">
      <AddressBar path="sweet-side" />
      <header className="topbar">
        <button type="button" onClick={onExit}>
          Back
        </button>
        <h2 className="t-outline">The Sweet Side</h2>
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
      {children}
      <Flash booth={booth} />
    </main>
  )

  if (state.phase === 'idle' || state.phase === 'starting') {
    return shell(
      <Window title="booth.exe" className="w-booth">
        <p role="status">Starting the camera… (｡•ᴗ•｡)</p>
      </Window>,
    )
  }

  if (state.phase === 'done') {
    return shell(
      <div className="desk-grid done">
        <Window title="print slot" className="w-print tilt-r">
          <StripReveal key={session} booth={booth} onRetake={() => setSession((n) => n + 1)} />
        </Window>
        <Window title="tray" className="w-tray tilt-l">
          <Tray shots={state.shots} />
        </Window>
      </div>,
    )
  }

  return shell(
    <div className="desk-grid">
      <Window title="booth.exe" className="w-booth tilt-l">
        <Preview video={booth.video} />
        {shooting && (
          <>
            <p className="shot-count">Shot {Math.min(state.shots.length + 1, 4)} of 4</p>
            <div className="countdown" aria-hidden="true">
              {state.countdown}
            </div>
            <p className="sr-only" role="status" aria-live="polite">
              {state.countdown ?? ''}
            </p>
          </>
        )}
        <Bow className="s-bow-b" />
      </Window>
      <Connector />
      <Window title="tray" className="w-tray tilt-r">
        <Tray shots={state.shots} />
        <Heart className="s-heart-b" />
      </Window>
      <Window title="notepad.txt" className="w-note tilt-l">
        {shooting ? (
          <p className="note">Hold still, and smile (&gt;ᴗ&lt;)</p>
        ) : (
          <>
            <FramePicker value={state.frame} onChange={(id) => booth.setFrame(id)} />
            <p className="note">Pick a frame, then start. Four shots, one strip.</p>
            <button type="button" className="primary" onClick={start}>
              Start
            </button>
          </>
        )}
        <Star className="s-star-b" />
      </Window>
    </div>,
  )
}
