import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { CameraErrorScreen } from './CameraErrorScreen.tsx'
import { BackButton } from './BackButton.tsx'
import { Flash } from './Flash.tsx'
import { PreviewStage } from './PreviewStage.tsx'
import { CustomizeScreen } from './CustomizeScreen.tsx'
import { ReviewScreen } from './ReviewScreen.tsx'
import { ResultScreen } from './ResultScreen.tsx'
import { SessionSetup } from './SessionSetup.tsx'
import type { SessionChoice } from './SessionSetup.tsx'
import { TogetherApartIntro } from './TogetherApartIntro.tsx'
import { TogetherApartResult } from './TogetherApartResult.tsx'
import { ShutterButton } from './ShutterButton.tsx'
import { AngelWings, Heart, PearlChain, Star } from './Stickers.tsx'
import { FrameOverlay } from './FrameOverlay.tsx'
import { Toolbar } from './Toolbar.tsx'
import { Tray } from './Tray.tsx'
import { useBooth, useBoothState } from './useBooth.ts'
import { Window } from './Window.tsx'
import type { Booth } from '../booth/index.ts'
import type { Invitation } from '../together-apart/types.ts'
import { fetchRemoteInvitation } from '../together-apart/remote.ts'
import { parseInvitation } from '../together-apart/letters.ts'
import { createDemoBooth } from './demoBooth.ts'
import { WORLD_CONFIG, type ThemeId } from './worldConfig.ts'

export interface SweetSideProps {
  onExit: () => void
  makeBooth?: () => Booth
  inviteToken?: string | null
  initialExperience?: 'solo' | 'together'
  /** App navigation uses the new staged journey; direct legacy embeds remain compatible. */
  guidedSetup?: boolean
  theme?: ThemeId
  onThemeChange?: (theme: ThemeId) => void
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
  )
}

type Experience = 'solo' | 'together-intro' | 'together-loading' | 'together-host' | 'together-guest' | 'together-complete'
type SoloStage = 'setup' | 'capture' | 'review' | 'customize'

export function SweetSide({
  onExit,
  makeBooth,
  inviteToken = null,
  initialExperience = 'solo',
  guidedSetup = false,
  theme = 'sweet',
  onThemeChange,
}: SweetSideProps) {
  const query = new URLSearchParams(location.search)
  const mockInviteUrl = import.meta.env.DEV ? query.get('mockInvite') : null
  const [session, setSession] = useState(0)
  const [sessionTheme, setSessionTheme] = useState<ThemeId>(theme)
  const config = WORLD_CONFIG[sessionTheme]
  const [experience, setExperience] = useState<Experience>(
    inviteToken || mockInviteUrl ? 'together-loading' : initialExperience === 'together' ? 'together-intro' : 'solo',
  )
  const [invitation, setInvitation] = useState<Invitation | null>(null)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [completedStrip, setCompletedStrip] = useState<string | null>(null)
  const [choice, setChoice] = useState<SessionChoice | null>(guidedSetup ? null : { layout: 'strip', source: 'camera', timerMs: 3000 })
  const [soloStage, setSoloStage] = useState<SoloStage>(guidedSetup ? 'setup' : 'capture')
  const captureActive =
    (experience === 'solo' && choice !== null) || experience === 'together-host' || experience === 'together-guest'
  const demo = import.meta.env.DEV && query.get('mock') === '1'
  const autoStart = experience !== 'solo' || choice?.source === 'camera'
  const booth = useBooth(makeBooth ?? (demo ? createDemoBooth : undefined), session, captureActive, autoStart)
  const state = useBoothState(booth)
  const shutterEnabled = booth !== null && state.phase === 'ready' && state.shots.length === 0
  const togetherTheme = sessionTheme === 'other' ? 'sweet' : sessionTheme

  useEffect(() => {
    onThemeChange?.(sessionTheme)
  }, [onThemeChange, sessionTheme])

  useEffect(() => {
    if (!booth) return
    if (state.shots.length === 0 && config.defaultFrame !== 'plain') booth.setFrame(config.defaultFrame)
    // Seasonal worlds (including a guest opening a seasonal invitation) see their default look from the first frame.
    const fromFirstFrame = state.shots.length === 0 && togetherTheme !== 'sweet'
    if ((state.phase === 'done' || fromFirstFrame) && sessionTheme !== 'sweet') booth.setFilter(config.defaultResultLook)
  }, [booth, config.defaultFrame, config.defaultResultLook, sessionTheme, togetherTheme, state.phase, state.shots.length])

  useEffect(() => {
    booth?.synth.setCap(0.3)
    if (booth && experience === 'solo') {
      booth.setFilter('filter:portrait-soft-glow')
    }
  }, [booth, experience])

  useEffect(() => {
    if (!booth || experience !== 'solo' || choice?.source !== 'upload' || !choice.files) return
    let cancelled = false
    Promise.all(choice.files.map((file) => createImageBitmap(file)))
      .then((images) => {
        if (cancelled) return images.forEach((image) => image.close?.())
        booth.loadPhotos(images)
        setSoloStage('review')
      })
      .catch(() => {
        if (!cancelled) {
          setChoice(null)
          setSoloStage('setup')
        }
      })
    return () => { cancelled = true }
  }, [booth, choice, experience])

  useEffect(() => {
    if (experience !== 'together-loading' || (!inviteToken && !mockInviteUrl)) return
    let cancelled = false
    const opening = inviteToken
      ? fetchRemoteInvitation(inviteToken).then((opened) => ({ ...opened, remote: true as const }))
      : fetch(mockInviteUrl!).then(async (response) => {
          if (!response.ok) throw new Error('The test invitation could not be loaded.')
          return parseInvitation(await response.text())
        })
    opening
      .then((opened) => {
        if (cancelled) return
        setSessionTheme(opened.theme ?? 'sweet')
        setInvitation(opened)
        setExperience('together-guest')
      })
      .catch((cause) => {
        if (cancelled) return
        setInviteError(cause instanceof Error ? cause.message : 'This invitation could not be opened.')
        setExperience('together-intro')
      })
    return () => {
      cancelled = true
    }
  }, [experience, inviteToken, mockInviteUrl])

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

  if (experience === 'together-complete' && completedStrip) {
    return (
      <main className="stage together-stage">
        <Window title="together-apart.complete" className="app-window together-window">
          <div className="together-complete-card">
            <h1 className="t-display">Together at last! ♡</h1>
            <img className="together-strip" src={completedStrip} alt="Completed shared four-row photo strip" />
            <a className="button primary" href={completedStrip} download="together-apart-smile-for-the-camera.png">
              Download shared strip
            </a>
            <div className="window-action-row"><BackButton label="Back to invitations" onClick={() => setExperience('together-intro')} /></div>
          </div>
        </Window>
      </main>
    )
  }

  if (experience === 'solo' && !choice) {
    return (
      <SessionSetup
        theme={sessionTheme}
        onBack={onExit}
        onContinue={(next) => {
          setChoice(next)
          setSoloStage(next.source === 'camera' ? 'capture' : 'review')
          setSession((value) => value + 1)
        }}
      />
    )
  }

  if (!captureActive) {
    return (
      <TogetherApartIntro
        loading={experience === 'together-loading'}
        error={inviteError}
        onStartHost={() => {
          setInvitation(null)
          setSession((n) => n + 1)
          setExperience('together-host')
        }}
        onOpenInvitation={(opened) => {
          setSessionTheme(opened.theme ?? 'sweet')
          setInvitation(opened)
          setSession((n) => n + 1)
          setExperience('together-guest')
        }}
        onOpenCompletion={(strip, _expiresAt, completionTheme) => {
          if (completionTheme) setSessionTheme(completionTheme)
          setCompletedStrip(strip)
          setExperience('together-complete')
        }}
        onBack={onExit}
      />
    )
  }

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
        onBack={experience === 'solo' ? onExit : () => setExperience('together-intro')}
        backLabel={experience === 'solo' ? 'Home' : 'Back to invitations'}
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
    <main className={`stage screen-booth theme-${sessionTheme}`}>
      <div className="device-scene booth-scene">
        <Window
          variant="device"
          title={title}
          headingLevel={level}
          className="app-window booth-window"
          sound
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
    if (experience === 'together-host' || experience === 'together-guest') {
      return (
        <TogetherApartResult
          key={session}
          booth={booth}
          state={state}
          role={experience === 'together-host' ? 'host' : 'guest'}
          invitation={invitation ?? undefined}
          theme={togetherTheme}
          onRetake={(index) => {
            booth.retake(index).catch(() => {
              /* shown through booth state */
            })
          }}
          onAgain={() => setSession((n) => n + 1)}
          onHome={() => setExperience('together-intro')}
        />
      )
    }
    if (!guidedSetup) {
      return (
        <ResultScreen
          key={session}
          booth={booth}
          state={state}
          onRetake={(index) => booth.retake(index).catch(() => {})}
          onTakeAnother={() => setSession((n) => n + 1)}
          onHome={onExit}
        />
      )
    }
    if (soloStage === 'customize') {
      return (
        <CustomizeScreen
          booth={booth}
          state={state}
          initialLayout={choice?.layout ?? 'strip'}
          theme={sessionTheme}
          onBack={() => setSoloStage('review')}
          onAgain={() => { setChoice(null); setSoloStage('setup'); setSession((n) => n + 1) }}
        />
      )
    }
    return (
      <ReviewScreen
        booth={booth}
        state={state}
        layout={choice?.layout ?? 'strip'}
        source={choice?.source ?? 'camera'}
        onRetake={(index) => booth.retake(index).catch(() => {})}
        onRetakeAll={() => { setChoice(null); setSoloStage('setup'); setSession((n) => n + 1) }}
        onCustomize={() => setSoloStage('customize')}
        onHome={onExit}
      />
    )
  }

  const starting = state.phase === 'idle' || state.phase === 'starting'
  const shotIndex = state.retakeIndex ?? Math.min(state.shots.length, 3)
  const shotNo = String(shotIndex + 1).padStart(2, '0')

  return shell(
    config.title,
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
                {!guidedSetup && <FrameOverlay frame={state.frame} />}
                <span className="live">● LIVE</span>
                {state.countdown !== null && (
                  <div className="countdown-overlay" aria-hidden="true">
                    {state.countdown}
                  </div>
                )}
              </>
            )}
          </div>
          <p className="shot-counter">SHOT {shotNo} / 04</p>
          <p className="prompt">smile for the camera (&gt;ᴗ&lt;)</p>
          <div className="capture-actions">
            <BackButton
              label="Exit"
              className="capture-secondary"
              onClick={experience === 'solo' ? onExit : () => setExperience('together-intro')}
            />
            <ShutterButton onClick={start} disabled={controlsDisabled} />
            <button
              type="button"
              className="capture-secondary"
              aria-label="Toggle fullscreen camera"
              onClick={() => {
                if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
                else document.documentElement.requestFullscreen?.().catch(() => {})
              }}
            >
              Full screen
            </button>
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {state.countdown ?? ''}
          </p>
        </div>

        <aside className="booth-panel" aria-labelledby="panel-title">
          <h2 id="panel-title" className="panel-title">
            Your photos ♡
          </h2>
          <Tray
            shots={state.shots}
            filter={state.filter}
            amount={state.filterAmount}
            hiddenIndex={state.retakeIndex}
            layout={choice?.layout ?? 'strip'}
          />
          <p className="panel-line">Timer 2.1s</p>
          {!guidedSetup && experience === 'solo' && state.shots.length === 0 && (
            <button type="button" className="together-entry" onClick={() => setExperience('together-intro')}>
              Together, Apart ♡
            </button>
          )}
          {experience !== 'solo' && <p className="panel-line">TOGETHER, APART MODE ♡</p>}
        </aside>
      </div>

      {!guidedSetup && (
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
      )}
    </>,
  )
}
