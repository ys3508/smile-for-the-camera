// Wires the Director runtime to React. Pure wiring: all story decisions stay in src/director.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createSynth } from '../audio/synth.ts'
import type { Synth } from '../audio/synth.ts'
import { createBooth } from '../booth/index.ts'
import type { Booth } from '../booth/index.ts'
import { createStubCompositor } from '../compositor/index.ts'
import { createRuntime } from '../director/index.ts'
import type { DirectorState, Input, Runtime, Scheduler } from '../director/index.ts'
import { createTimedSignals } from '../signals/index.ts'
import { initialView, reduceView, restoreFade, withReceipt, withStrip } from './otherView.ts'
import type { OtherView } from './otherView.ts'

export type MakeBooth = (deps: { synth: Synth }) => Booth

export interface DirectorSnapshot {
  view: OtherView
  state: DirectorState
  /** Null until the phase is SWEET or later, and again after exit. */
  booth: Booth | null
}

export interface DirectorHandle extends DirectorSnapshot {
  dispatch(input: Input): void
  /** Pass to `booth.runSequence({ upTo: 3, beforeShutter })`. */
  beforeShutter(index: number): Promise<void>
}

export interface DirectorStore {
  subscribe(listener: () => void): () => void
  getSnapshot(): DirectorSnapshot
  dispatch(input: Input): void
  beforeShutter(index: number): Promise<void>
  activate(): void
  dispose(): void
}

const PLAYING = new Set(['SWEET', 'UNEASE', 'BREACH', 'TAKEN', 'DEVELOP', 'RECEIPT'])
const OTHER_CAP = { gentle: 0.2, full: 0.35 } as const

export function createDirectorStore(
  makeBooth: MakeBooth,
  getOnNavigate: () => ((to: 'sweet') => void) | undefined = () => undefined,
  synth: Synth = createSynth(),
): DirectorStore {
  const listeners = new Set<() => void>()
  let view: OtherView = initialView
  let booth: Booth | null = null
  let detach: (() => void) | null = null
  let muted = false
  let snapshot: DirectorSnapshot

  // The Other Side defaults to Gentle before the consent choice is confirmed.
  synth.setCap(OTHER_CAP.gentle)

  // The timer scheduler is wrapped so that state changes made by ticks reach React.
  const scheduler: Scheduler = {
    now: () => performance.now(),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
    setInterval: (fn, ms) =>
      setInterval(() => {
        fn()
        sync()
      }, ms),
    clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>),
  }

  const runtime: Runtime = createRuntime({
    booth: () => booth,
    synth: () => synth,
    compositor: createStubCompositor({
      buildStrip: () => {
        if (!booth) return Promise.reject(new Error('no booth'))
        return booth.buildStrip()
      },
    }),
    signals: createTimedSignals(),
    scheduler,
    onView: (effect) => {
      view = reduceView(view, effect)
      if (effect.op === 'navigate') {
        const to = effect.to
        const cb = getOnNavigate()
        if (!muted && cb) cb(to)
      }
      sync(true)
    },
    onDeveloped: (blob) => {
      view = withStrip(view, blob)
      sync(true)
    },
    onReceipt: (img) => {
      view = withReceipt(view, img)
      sync(true)
    },
  })

  snapshot = { view, state: runtime.state, booth }

  function notify(): void {
    for (const l of [...listeners]) l()
  }

  function releaseBooth(): void {
    detach?.()
    detach = null
    booth = null
  }

  function buildBoothIfDue(): boolean {
    const phase = runtime.state.phase
    if (PLAYING.has(phase)) {
      if (booth) return false
      // Built only now, so the camera never starts before the user pressed Start.
      const b = makeBooth({ synth })
      // Older test/host adapters may implement only the Director-facing Booth subset.
      b.setFilter?.('filter:vintage-expired-film')
      booth = b
      const off = runtime.attach(b)
      const offShot = b.onShot(() => {
        view = restoreFade(view)
        sync()
      })
      detach = () => {
        off()
        offShot()
      }
      b.start().catch(() => {
        /* the failure is shown through booth state */
      })
      return true
    }
    if (booth && phase === 'IDLE') {
      releaseBooth()
      return true
    }
    return false
  }

  function sync(force = false): void {
    const changedBooth = buildBoothIfDue()
    const prev = snapshot
    const s = runtime.state
    const stateChanged =
      s.phase !== prev.state.phase ||
      s.beat !== prev.state.beat ||
      s.shots !== prev.state.shots ||
      s.intensity !== prev.state.intensity
    if (!force && !changedBooth && !stateChanged && view === prev.view) return
    snapshot = { view, state: s, booth }
    notify()
  }

  return {
    subscribe(l) {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    getSnapshot: () => snapshot,
    dispatch(input) {
      if (runtime.state.phase === 'IDLE' && input.type === 'enter') synth.setCap(OTHER_CAP.gentle)
      if (runtime.state.phase === 'CONSENT' && input.type === 'setIntensity') {
        synth.setCap(OTHER_CAP[input.intensity])
      }
      if (runtime.state.phase === 'CONSENT' && input.type === 'start') {
        synth.setCap(OTHER_CAP[runtime.state.intensity])
      }
      if (input.type === 'enter' || input.type === 'start') synth.unlock() // inside the user gesture
      if (input.type === 'enter') view = initialView
      runtime.dispatch(input)
      sync(true)
    },
    beforeShutter: (index) => runtime.beforeShutter(index),
    activate() {
      muted = false
    },
    dispose() {
      muted = true
      runtime.dispatch({ type: 'exit' }) // clears timers, stops audio and the camera
      releaseBooth()
      view = initialView
      sync(true)
    },
  }
}

export function useDirector(
  makeBooth: MakeBooth = (deps) => createBooth(deps),
  onNavigate?: (to: 'sweet') => void,
): DirectorHandle {
  const navRef = useRef(onNavigate)
  const makeRef = useRef(makeBooth)
  useEffect(() => {
    navRef.current = onNavigate
    makeRef.current = makeBooth
  })
  const [store] = useState(() => createDirectorStore((d) => makeRef.current(d), () => navRef.current))
  useEffect(() => {
    store.activate()
    return () => store.dispose()
  }, [store])
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return { ...snap, dispatch: store.dispatch, beforeShutter: store.beforeShutter }
}
