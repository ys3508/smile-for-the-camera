import { useEffect, useRef, useState } from 'react'
import type { Booth } from '../booth/index.ts'
import { CameraErrorScreen } from './CameraErrorScreen.tsx'
import { BackButton } from './BackButton.tsx'
import { CustomizeScreen } from './CustomizeScreen.tsx'
import { Flash } from './Flash.tsx'
import { HorrorOverlay, type HorrorMoment } from './HorrorOverlay.tsx'
import { PreviewStage } from './PreviewStage.tsx'
import { ReviewScreen } from './ReviewScreen.tsx'
import { SessionSetup, type SessionChoice } from './SessionSetup.tsx'
import { SharedResultPreview } from './SharedResultPreview.tsx'
import { ShutterButton } from './ShutterButton.tsx'
import { Tray } from './Tray.tsx'
import { useBooth, useBoothState } from './useBooth.ts'
import { Window } from './Window.tsx'
import { WORLD_CONFIG, type ThemeId } from './worldConfig.ts'
import { createHorrorSeed, createHorrorSession, HORROR_TIMING } from './horrorSession.ts'

type Stage = 'setup' | 'capture' | 'result' | 'review' | 'customize'

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason) }, { once: true })
  })
}

function nextPaint(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    let fallback = 0
    let firstFrame = 0
    let secondFrame = 0
    const finish = () => {
      clearTimeout(fallback)
      resolve()
    }
    if (typeof requestAnimationFrame === 'function') {
      firstFrame = requestAnimationFrame(() => { secondFrame = requestAnimationFrame(finish) })
    }
    fallback = window.setTimeout(finish, 80)
    signal.addEventListener('abort', () => {
      clearTimeout(fallback)
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(firstFrame)
        cancelAnimationFrame(secondFrame)
      }
      reject(signal.reason)
    }, { once: true })
  })
}

export function WorldPhotoBooth({ theme, onExit, makeBooth, horrorSeed }: { theme: ThemeId; onExit: () => void; makeBooth?: () => Booth; horrorSeed?: number }) {
  const config = WORLD_CONFIG[theme]
  const [session, setSession] = useState(0)
  const [choice, setChoice] = useState<SessionChoice | null>(null)
  const [stage, setStage] = useState<Stage>('setup')
  const [moment, setMoment] = useState<HorrorMoment>('quiet')
  const [minusOne, setMinusOne] = useState(false)
  const newHorrorPlan = (intensity: SessionChoice['horrorIntensity'] = 'gentle') => createHorrorSession(horrorSeed ?? createHorrorSeed(), intensity)!
  const [horror, setHorror] = useState(() => newHorrorPlan())
  const runAbort = useRef<AbortController | null>(null)
  const scareTimer = useRef<number | null>(null)
  const booth = useBooth(makeBooth, session, choice !== null, choice?.source === 'camera')
  const state = useBoothState(booth)

  // Defaults are selected from the first frame on. Sweet keeps its untouched live preview and gets its look after capture.
  useEffect(() => {
    if (!booth || state.shots.length > 0) return
    if (config.defaultFrame !== 'plain') booth.setFrame(config.defaultFrame)
    if (theme !== 'sweet') booth.setFilter(config.defaultResultLook)
  }, [booth, config.defaultFrame, config.defaultResultLook, theme, state.phase, state.shots.length])
  const liveFilter = theme === 'sweet' ? 'none' : state.filter

  useEffect(() => {
    if (!booth || !choice?.files || choice.source !== 'upload') return
    let cancelled = false
    Promise.all(choice.files.map((file) => createImageBitmap(file))).then((images) => {
      if (cancelled) return images.forEach((image) => image.close?.())
      booth.loadPhotos(images)
      booth.setFilter(config.defaultResultLook)
      setStage('result')
    })
    return () => { cancelled = true }
  }, [booth, choice, config.defaultResultLook])

  const exit = () => {
    runAbort.current?.abort(new DOMException('Session exited', 'AbortError'))
    if (scareTimer.current !== null) window.clearTimeout(scareTimer.current)
    booth?.synth.stopAll()
    onExit()
  }

  useEffect(() => () => {
    runAbort.current?.abort(new DOMException('Session closed', 'AbortError'))
    if (scareTimer.current !== null) window.clearTimeout(scareTimer.current)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') exit() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  if (!choice || stage === 'setup') return <SessionSetup theme={theme} onBack={exit} onContinue={(next) => { setChoice(next); setStage('capture'); setSession((n) => n + 1); setHorror(newHorrorPlan(next.horrorIntensity)) }} />
  if (!booth) return null
  if (state.phase === 'error' && state.error) return <CameraErrorScreen kind={state.error} onRetry={() => booth.start().catch(() => {})} onBack={exit} />
  if (stage === 'result' && state.phase === 'done') return <SharedResultPreview booth={booth} layout={choice.layout} theme={theme} onReview={() => setStage('review')} onCustomize={() => setStage('customize')} onHome={exit} />
  if (stage === 'review' && state.phase === 'done') return <ReviewScreen booth={booth} state={state} layout={choice.layout} source={choice.source} original onRetake={(index) => { if (theme === 'sweet') booth.setFilter('none'); booth.retake(index).then(() => { booth.setFilter(config.defaultResultLook); setStage('review') }).catch(() => {}) }} onRetakeAll={() => { setChoice(null); setStage('setup'); setSession((n) => n + 1) }} onCustomize={() => setStage('customize')} onHome={() => setStage('result')} homeLabel="Back to results" />
  if (stage === 'customize' && state.phase === 'done') return <CustomizeScreen booth={booth} state={state} initialLayout={choice.layout} theme={theme} onBack={() => setStage('result')} onAgain={() => { setChoice(null); setStage('setup'); setSession((n) => n + 1) }} />

  const start = async () => {
    if (state.phase !== 'ready' || state.shots.length) return
    booth.synth.unlock()
    const countStepMs = choice.timerMs / 3
    const controller = new AbortController()
    runAbort.current = controller
    try {
      if (!config.horror) await booth.runSequence({ countStepMs })
      else {
        const timing = HORROR_TIMING[horror.intensity]
        await booth.runSequence({
          upTo: 3,
          countStepMs,
          onCountdown: (index, value) => {
            if (index !== horror.scareShot || value !== horror.scareCountdown || controller.signal.aborted) return
            setMoment('first-scare')
            booth.synth.play('knock', { volume: timing.soundVolume * 0.65, durationMs: 100 })
            scareTimer.current = window.setTimeout(() => setMoment('quiet'), timing.firstEncounterMs)
          },
        })
        if (scareTimer.current !== null) window.clearTimeout(scareTimer.current)
        setMoment('fake-ending')
        await wait(timing.fakeCompleteMs, controller.signal)
        setMoment('surprise')
        setMinusOne(true)
        booth.synth.play('knock', { volume: timing.soundVolume, durationMs: 180 })
        await nextPaint(controller.signal)
        await wait(timing.reactionCaptureMs, controller.signal)
        await booth.capture({ silent: true })
        setMoment('quiet')
        setMinusOne(false)
      }
      booth.setFilter(config.defaultResultLook)
      setStage('result')
    } catch {
      if (!controller.signal.aborted) { setMoment('quiet'); setMinusOne(false) }
    } finally {
      if (runAbort.current === controller) runAbort.current = null
    }
  }
  const starting = state.phase === 'idle' || state.phase === 'starting'
  const controlsDisabled = state.phase !== 'ready' || state.shots.length > 0
  return (
    <main className={`stage screen-booth shared-world-booth theme-${theme} ${config.horror ? 'other-world-booth' : ''}`}>
      {config.horror && <div className="other-world" aria-hidden="true" />}
      <div className="device-scene booth-scene">
        <Window variant="device" title={config.title} headingLevel={1} className="app-window booth-window" sound>
          <div className="booth-grid"><div className="booth-left"><div className="preview-wrap">
            {starting ? <p className="camera-starting" role="status">starting camera…</p> : <><PreviewStage booth={booth} filter={liveFilter} amount={state.filterAmount} /><span className="live">● LIVE</span>{(minusOne || state.countdown !== null) && <div className="countdown-overlay">{minusOne ? -1 : state.countdown}</div>}</>}
          </div><p className="shot-counter">SHOT {String(Math.min(state.shots.length + 1, 4)).padStart(2, '0')} / 04</p><p className="prompt">{moment === 'fake-ending' ? 'your photos are ready ♡' : config.horror ? 'stay close…' : theme === 'christmas' ? 'make a little holiday memory ★' : theme === 'halloween' ? 'moonlight, camera, smile ☾' : 'smile for the camera (>ᴗ<)'}</p><div className="capture-actions"><BackButton label="Exit" onClick={exit} className="capture-secondary" /><ShutterButton onClick={start} disabled={controlsDisabled} /></div></div>
          <aside className="booth-panel"><h2 className="panel-title">Your photos ♡</h2><Tray shots={state.shots} filter={liveFilter} amount={state.filterAmount} layout={choice.layout} /><p className="panel-line">Timer {choice.timerMs / 1000}s</p></aside></div>
          {config.horror && <HorrorOverlay moment={minusOne ? 'surprise' : moment} side={horror.side} entity={horror.entity} intensity={horror.intensity} />}
        </Window>
      </div><Flash booth={booth} />
    </main>
  )
}
