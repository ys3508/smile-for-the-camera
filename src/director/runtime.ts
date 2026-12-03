// Runtime: feeds the pure Director with ticks, booth events and signals, and performs its effects.
// Imports only types from booth, audio, compositor and signals. No network APIs.
import type { Booth, Img } from '../booth/index.ts'
import type { Synth } from '../audio/synth.ts'
import type { Compositor } from '../compositor/types.ts'
import type { Signals } from '../signals/types.ts'
import { initialState, reduce } from './machine.ts'
import { HOLD_ZERO_EXTRA_MS } from './timeline.ts'
import type { DirectorState, Effect, Input, ShadeRef } from './types.ts'

export interface Scheduler {
  now(): number
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(h: unknown): void
  setInterval(fn: () => void, ms: number): unknown
  clearInterval(h: unknown): void
}

export interface RuntimeDeps {
  booth: () => Booth | null
  synth: () => Synth | null
  compositor: Compositor
  signals: Signals
  root?: { style: { setProperty(name: string, value: string): void } }
  scheduler?: Scheduler
  tickMs?: number
  onView?: (effect: Extract<Effect, { kind: 'ui' }>) => void
  /** Receives the developed strip PNG from the compositor. */
  onDeveloped?: (blob: Blob) => void
  /** Receives the receipt image from the compositor. */
  onReceipt?: (img: Img) => void
  log?: (e: unknown) => void
}

export interface Runtime {
  readonly state: DirectorState
  dispatch(input: Input): void
  /** Wires booth events and signals. Returns a disposer. */
  attach(booth: Booth): () => void
  /** Resolves after HOLD_ZERO_EXTRA_MS for index 2, otherwise at once. Pass to runSequence. */
  beforeShutter(index: number): Promise<void>
  destroy(): void
}

function defaultScheduler(): Scheduler {
  return {
    now: () => performance.now(),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
    setInterval: (fn, ms) => setInterval(fn, ms),
    clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>),
  }
}

/** Waits for the hold on shot 3's zero before the shutter (requirement 10.x). */
export function beforeShutter(index: number, scheduler: Scheduler = defaultScheduler()): Promise<void> {
  if (index !== 2) return Promise.resolve()
  return new Promise((resolve) => {
    scheduler.setTimeout(resolve, HOLD_ZERO_EXTRA_MS)
  })
}

export function createRuntime(deps: RuntimeDeps): Runtime {
  const scheduler = deps.scheduler ?? defaultScheduler()
  const tickMs = deps.tickMs ?? 100
  const log = deps.log ?? ((e: unknown) => console.error(e))
  const getRoot = () => deps.root ?? (globalThis.document?.documentElement as unknown as NonNullable<RuntimeDeps['root']> | undefined)

  let state: DirectorState = initialState
  const handles = new Set<unknown>()
  let ticker: unknown = null
  let lastTickAt = 0
  let destroyed = false

  function stopTicker(): void {
    if (ticker !== null) scheduler.clearInterval(ticker)
    ticker = null
  }

  function syncTicker(): void {
    const wants = state.phase !== 'IDLE' && state.phase !== 'CONSENT' && !destroyed
    if (wants && ticker === null) {
      lastTickAt = scheduler.now()
      ticker = scheduler.setInterval(() => {
        const now = scheduler.now()
        const dtMs = Math.max(0, now - lastTickAt)
        lastTickAt = now
        dispatch({ type: 'tick', dtMs })
      }, tickMs)
    } else if (!wants) {
      stopTicker()
    }
  }

  function cancelAll(): void {
    for (const h of handles) scheduler.clearTimeout(h)
    handles.clear()
  }

  async function resolveImage(ref: ShadeRef, index: number): Promise<Img | null> {
    const booth = deps.booth()
    const captured = booth?.state.shots[index]?.captured
    if (!captured) throw new Error(`no captured shot at index ${index}`)
    if ('clean' in ref) return captured
    return deps.compositor.shade(captured, ref.shade)
  }

  async function perform(effect: Effect): Promise<void> {
    switch (effect.kind) {
      case 'ui':
        deps.onView?.(effect)
        return
      case 'decay':
        getRoot()?.style.setProperty('--decay', String(effect.value))
        return
      case 'audio': {
        const synth = deps.synth()
        if (!synth) return
        if (effect.sound === 'stop') synth.stopAll()
        else if (effect.sound === 'shutter') synth.shutter(effect.volume)
        else synth.play(effect.sound, { volume: effect.volume, durationMs: effect.durationMs })
        return
      }
      case 'booth': {
        const booth = deps.booth()
        if (!booth) return
        if (effect.op === 'capture') {
          await booth.capture({ silent: true })
        } else if (effect.op === 'setThumbnail') {
          const img = await resolveImage(effect.image, effect.index)
          if (img) booth.setThumbnail(effect.index, img)
        } else {
          const img = await resolveImage(effect.image, effect.index)
          if (img) booth.setPrint(effect.index, img)
        }
        return
      }
      case 'compositor': {
        const c = deps.compositor
        if (effect.op === 'setMirrorDelay') await c.setMirrorDelay(effect.ms)
        else if (effect.op === 'freezeMirror') await c.freezeMirror()
        else if (effect.op === 'unfreezeMirror') await c.unfreezeMirror()
        else if (effect.op === 'develop') deps.onDeveloped?.(await c.develop(effect.frames))
        else deps.onReceipt?.(await c.receipt(effect.lines))
        return
      }
      case 'stop-camera': {
        const booth = deps.booth()
        if (!booth) return
        if (effect.reason === 'exit') booth.end()
        else booth.stopCamera()
        return
      }
    }
  }

  /** Runs one effect. Never throws and never blocks the caller. */
  function run(effect: Effect): void {
    try {
      perform(effect).catch((e) => safeLog(e))
    } catch (e) {
      safeLog(e)
    }
  }

  function safeLog(e: unknown): void {
    try {
      log(e)
    } catch {
      /* logging must not break the story */
    }
  }

  function schedule(effect: Effect): void {
    if (effect.delayMs <= 0) {
      run(effect)
      return
    }
    const h = scheduler.setTimeout(() => {
      handles.delete(h)
      if (!destroyed) run(effect)
    }, effect.delayMs)
    handles.add(h)
  }

  function resetToIdle(): void {
    cancelAll()
    stopTicker()
    try {
      deps.synth()?.stopAll()
    } catch (e) {
      safeLog(e)
    }
    try {
      getRoot()?.style.setProperty('--decay', '0')
    } catch (e) {
      safeLog(e)
    }
    for (const op of [() => deps.compositor.setMirrorDelay(0), () => deps.compositor.unfreezeMirror()]) {
      try {
        void Promise.resolve(op()).catch(safeLog)
      } catch (e) {
        safeLog(e)
      }
    }
  }

  function dispatch(input: Input): void {
    if (destroyed) return
    const prev = state
    const out = reduce(state, input)
    state = out.state
    const exiting = input.type === 'exit' && state.phase === 'IDLE'
    if (exiting && prev.phase !== 'IDLE') cancelAll()
    for (const e of out.effects) schedule(e)
    if (exiting) resetToIdle()
    else syncTicker()
  }

  function attach(booth: Booth): () => void {
    const offShot = booth.onShot((index) => dispatch({ type: 'shot', index }))
    const offFlash = booth.onFlash(() => dispatch({ type: 'flash' }))
    const offSignals = deps.signals.subscribe((name, value) => dispatch({ type: 'signal', name, value }))
    return () => {
      offShot()
      offFlash()
      offSignals()
    }
  }

  function destroy(): void {
    destroyed = true
    cancelAll()
    stopTicker()
  }

  return {
    get state() {
      return state
    },
    dispatch,
    attach,
    beforeShutter: (index) => beforeShutter(index, scheduler),
    destroy,
  }
}
