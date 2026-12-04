import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { CameraErrorScreen } from './CameraErrorScreen.tsx'
import { Flash } from './Flash.tsx'
import { FrameOverlay } from './FrameOverlay.tsx'
import { PreviewStage } from './PreviewStage.tsx'
import { ResultScreen } from './ResultScreen.tsx'
import { ShutterButton } from './ShutterButton.tsx'
import {
  AngelWings,
  Bandage,
  Bow,
  EyeHeart,
  Heart,
  PawPrint,
  PearlChain,
  PixelHeart,
  Star,
} from './Stickers.tsx'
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

function isInteractiveTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
  )
}

export function SweetSide({ onExit, makeBooth }: SweetSideProps) {
  const [session, setSession] = useState(0)
  const booth = useBooth(makeBooth, session)
  const state = useBoothState(booth)
  const shutterEnabled = booth !== null && state.phase === 'ready' && state.shots.length === 0

  useEffect(() => {
    booth?.synth.setCap(0.3)
  }, [booth])

  useEffect(() => {
    if (!shutterEnabled || !booth) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.key !== ' ' && e.key !== 'Enter') ||
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        isInteractiveTarget(e.target)
      ) {
        return
      }
      e.preventDefault()
      booth.synth.unlock()
      booth.runSequence().catch(() => {
        /* ended or interrupted; state already reflects it */
      })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [booth, shutterEnabled])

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

  const controlsDisabled = state.phase !== 'ready' || state.shots.length > 0

  const start = () => {
    if (controlsDisabled) return
    booth.synth.unlock()
    booth.runSequence().catch(() => {
      /* ended or interrupted; state already reflects it */
    })
  }

  const shell = (title: string, children: ReactNode, level: 1 | 2 = 1) => (
    <main className="stage screen-booth">
      <div className="device-scene booth-scene">
        <Window
          variant="device"
          title={title}
          headingLevel={level}
          className="app-window booth-window"
          sound
          deviceControls={
            <>
              <ShutterButton onClick={start} disabled={controlsDisabled} />
              <button type="button" className="device-round device-back" onClick={onExit}>
                Back
              </button>
            </>
          }
        >
          {children}
          <div className="device-cluster cluster-top-right">
            <AngelWings className="cluster-wings" />
            <Heart className="cluster-heart pink" />
            <Star className="cluster-star" />
            <PearlChain className="cluster-pearls" />
          </div>
        </Window>
      </div>
      <Flash booth={booth} />
    </main>
  )

  if (state.phase === 'done') {
    return (
      <ResultScreen
        key={session}
        booth={booth}
        state={state}
        onRetake={(index) => {
          booth.retake(index).catch(() => {
            /* shown through booth state */
          })
        }}
        onTakeAnother={() => setSession((n) => n + 1)}
        onHome={onExit}
      />
    )
  }

  const starting = state.phase === 'idle' || state.phase === 'starting'
  const shotIndex = state.retakeIndex ?? Math.min(state.shots.length, 3)
  const shotNo = String(shotIndex + 1).padStart(2, '0')

  return shell(
    TITLE,
    <>
      <div className="booth-grid">
        <div className="booth-left">
          <div className="preview-wrap">
            {starting ? (
              <p className="camera-starting" role="status">
                starting camera… (｡•ᴗ•｡)
              </p>
            ) : (
              <>
                <PreviewStage booth={booth} filter={state.filter} amount={state.filterAmount} />
                <FrameOverlay frame={state.frame} />
                <span className="live">● LIVE</span>
                {state.countdown !== null && (
                  <div className="countdown-overlay" aria-hidden="true">
                    {state.countdown}
                  </div>
                )}
              </>
            )}
            <div className="preview-stickers" aria-hidden="true">
              <Heart className="frame-sticker fs-01 tone-bubble" />
              <Star className="frame-sticker fs-02 tone-ink" />
              <Bow className="frame-sticker fs-03 tone-bubble" />
              <PawPrint className="frame-sticker fs-04 tone-ink" />
              <PixelHeart className="frame-sticker fs-05 tone-bubble" />
              <Bandage className="frame-sticker fs-06 tone-baby" />
              <Heart className="frame-sticker fs-07 tone-ink" />
              <Star className="frame-sticker fs-08 tone-bubble" />
              <EyeHeart className="frame-sticker fs-09 tone-bubble" />
              <Bow className="frame-sticker fs-10 tone-ink" />
              <PawPrint className="frame-sticker fs-11 tone-bubble" />
              <PixelHeart className="frame-sticker fs-12 tone-ink" />
              <Bandage className="frame-sticker fs-13 tone-baby" />
              <Heart className="frame-sticker fs-14 tone-bubble" />
              <Star className="frame-sticker fs-15 tone-ink" />
              <Heart className="frame-sticker fs-16 tone-ink" />
            </div>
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
          <Tray shots={state.shots} filter={state.filter} amount={state.filterAmount} hiddenIndex={state.retakeIndex} />
          <p className="panel-line">Timer 2.1s</p>
        </aside>
      </div>

      <Toolbar
        frame={state.frame}
        filter={state.filter}
        amount={state.filterAmount}
        disabled={controlsDisabled}
        side="sweet"
        onFrame={(id) => booth.setFrame(id)}
        onFilter={(id) => booth.setFilter(id)}
        onAmount={(amount) => booth.setFilterAmount(amount)}
      />
    </>,
  )
}
