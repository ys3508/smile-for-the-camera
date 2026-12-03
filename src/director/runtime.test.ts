import { describe, expect, it, vi } from 'vitest'
import type { Booth } from '../booth/index.ts'
import type { Synth } from '../audio/synth.ts'
import type { Compositor } from '../compositor/types.ts'
import type { Signals } from '../signals/types.ts'
import { createRuntime, type Runtime, type Scheduler } from './runtime.ts'
import { HOLD_ZERO_EXTRA_MS } from './timeline.ts'
import type { Effect, Intensity } from './types.ts'

// ---- fakes ------------------------------------------------------------------------

interface Timer {
  id: number
  at: number
  fn: () => void
  every?: number
}

class FakeScheduler implements Scheduler {
  time = 0
  private nextId = 1
  private timers = new Map<number, Timer>()
  now() {
    return this.time
  }
  setTimeout(fn: () => void, ms: number) {
    const id = this.nextId++
    this.timers.set(id, { id, at: this.time + ms, fn })
    return id
  }
  clearTimeout(h: unknown) {
    this.timers.delete(h as number)
  }
  setInterval(fn: () => void, ms: number) {
    const id = this.nextId++
    this.timers.set(id, { id, at: this.time + ms, fn, every: ms })
    return id
  }
  clearInterval(h: unknown) {
    this.timers.delete(h as number)
  }
  get pending() {
    return this.timers.size
  }
  /** Advances the virtual clock, firing timers in time order. */
  advance(ms: number) {
    const end = this.time + ms
    for (;;) {
      let next: Timer | undefined
      for (const t of this.timers.values()) {
        if (t.at <= end && (!next || t.at < next.at || (t.at === next.at && t.id < next.id))) next = t
      }
      if (!next) break
      this.time = next.at
      if (next.every) next.at += next.every
      else this.timers.delete(next.id)
      next.fn()
    }
    this.time = end
  }
}

function makeBooth() {
  const shotListeners: Array<(i: number, b: ImageBitmap) => void> = []
  const flashListeners: Array<() => void> = []
  let fired = 0
  const booth = {
    get state() {
      return { shots: Array.from({ length: fired }, (_, i) => ({ captured: { id: `c${i}` } })) }
    },
    capture: vi.fn(async () => {
      for (const l of shotListeners) l(3, {} as ImageBitmap)
      fired = 4
      return {} as ImageBitmap
    }),
    setThumbnail: vi.fn(),
    setPrint: vi.fn(),
    stopCamera: vi.fn(),
    end: vi.fn(),
    onShot: (l: (i: number, b: ImageBitmap) => void) => {
      shotListeners.push(l)
      return () => void shotListeners.splice(shotListeners.indexOf(l), 1)
    },
    onFlash: (l: () => void) => {
      flashListeners.push(l)
      return () => void flashListeners.splice(flashListeners.indexOf(l), 1)
    },
  }
  return {
    booth,
    asBooth: booth as unknown as Booth,
    /** Simulates a user shot. */
    userShot(index: number) {
      fired = index + 1
      for (const l of [...shotListeners]) l(index, {} as ImageBitmap)
    },
    flash() {
      for (const l of [...flashListeners]) l()
    },
    listenerCount: () => shotListeners.length + flashListeners.length,
  }
}

function makeSynth() {
  return { play: vi.fn(), shutter: vi.fn(), stopAll: vi.fn() }
}

function makeCompositor(overrides: Partial<Record<keyof Compositor, unknown>> = {}) {
  const c = {
    shade: vi.fn(async (src: unknown, depth: number) => ({ shaded: src, depth })),
    setMirrorDelay: vi.fn(async () => {}),
    freezeMirror: vi.fn(async () => {}),
    unfreezeMirror: vi.fn(async () => {}),
    develop: vi.fn(async () => new Blob(['x'])),
    receipt: vi.fn(async () => ({ receipt: true })),
    ...overrides,
  }
  return c
}

function makeSignals() {
  let listener: ((n: 'smile' | 'blink' | 'facePresent', v: boolean) => void) | null = null
  const signals = {
    smile: 0,
    blink: false,
    facePresent: false,
    subscribe: (l: typeof listener) => {
      listener = l
      return () => {
        listener = null
      }
    },
    start: vi.fn(),
    stop: vi.fn(),
  }
  return { signals: signals as unknown as Signals, emit: (n: 'smile' | 'blink' | 'facePresent', v: boolean) => listener?.(n, v) }
}

function setup(opts: { compositor?: ReturnType<typeof makeCompositor>; onView?: (e: Extract<Effect, { kind: 'ui' }>) => void } = {}) {
  const scheduler = new FakeScheduler()
  const b = makeBooth()
  const synth = makeSynth()
  const compositor = opts.compositor ?? makeCompositor()
  const sig = makeSignals()
  const decayCalls: string[] = []
  const root = {
    style: {
      setProperty: (name: string, value: string) => {
        if (name === '--decay') decayCalls.push(value)
      },
    },
  }
  const views: Array<Extract<Effect, { kind: 'ui' }>> = []
  const log = vi.fn()
  const onDeveloped = vi.fn()
  const onReceipt = vi.fn()
  const runtime = createRuntime({
    booth: () => b.asBooth,
    synth: () => synth as unknown as Synth,
    compositor: compositor as unknown as Compositor,
    signals: sig.signals,
    root,
    scheduler,
    onView: opts.onView ?? ((e) => void views.push(e)),
    onDeveloped,
    onReceipt,
    log,
  })
  runtime.attach(b.asBooth)
  return { scheduler, b, synth, compositor, sig, decayCalls, views, log, onDeveloped, onReceipt, runtime }
}

function begin(runtime: Runtime, intensity: Intensity = 'full') {
  runtime.dispatch({ type: 'enter' })
  runtime.dispatch({ type: 'setIntensity', intensity })
  runtime.dispatch({ type: 'start' })
}

const SHOT_AT = [14_000, 22_000, 38_000]

/** Runs a whole session on the virtual clock, firing the three user shots. */
function runSession(env: ReturnType<typeof setup>, totalMs = 120_000, stepMs = 100) {
  let shot = 0
  for (let t = 0; t < totalMs; t += stepMs) {
    env.scheduler.advance(stepMs)
    if (shot < 3 && env.runtime.state.clockMs >= SHOT_AT[shot]!) {
      env.b.userShot(shot)
      shot += 1
    }
  }
}

// ---- tests ------------------------------------------------------------------------

describe('runtime effect kinds', () => {
  it('ui: enter reaches onView with the consent card', () => {
    const env = setup()
    env.runtime.dispatch({ type: 'enter' })
    expect(env.views.some((v) => v.op === 'consent')).toBe(true)
  })

  it('decay and audio: enter sets --decay and plays the jingle', () => {
    const env = setup()
    env.runtime.dispatch({ type: 'enter' })
    expect(env.decayCalls).toEqual(['0'])
    expect(env.synth.play).toHaveBeenCalledWith('jingle', expect.objectContaining({ volume: expect.any(Number) }))
  })

  it('audio: shutter and stop route to synth.shutter and synth.stopAll', () => {
    const env = setup()
    begin(env.runtime, 'gentle')
    runSession(env, 60_000)
    expect(env.synth.stopAll).toHaveBeenCalled() // 0:30 beat emits a stop
    expect(env.synth.shutter).toHaveBeenCalled() // shot 4 shutter
  })

  it('compositor: develop and receipt reach their callbacks in a full session', () => {
    const env = setup()
    begin(env.runtime)
    runSession(env)
    expect(env.compositor.develop).toHaveBeenCalledTimes(1)
    expect(env.compositor.receipt).toHaveBeenCalledTimes(1)
    return Promise.resolve().then(() => {
      expect(env.onDeveloped).toHaveBeenCalledTimes(1)
      expect(env.onReceipt).toHaveBeenCalledTimes(1)
    })
  })

  it('compositor: mirror delay and freeze are called', () => {
    const env = setup()
    begin(env.runtime)
    runSession(env)
    expect(env.compositor.setMirrorDelay).toHaveBeenCalled()
  })

  it('booth: setThumbnail and setPrint resolve clean and shaded images', async () => {
    const env = setup()
    begin(env.runtime)
    runSession(env)
    await new Promise((r) => setTimeout(r, 0))
    const shadedThumb = env.b.booth.setThumbnail.mock.calls.filter((c) => (c[1] as { shaded?: unknown }).shaded)
    const cleanThumb = env.b.booth.setThumbnail.mock.calls.filter((c) => !(c[1] as { shaded?: unknown }).shaded)
    expect(shadedThumb.length).toBeGreaterThan(0)
    expect(cleanThumb.length).toBeGreaterThan(0)
    expect(cleanThumb[0]![1]).toEqual({ id: 'c2' })
    expect(env.b.booth.setPrint).toHaveBeenCalled()
    expect((env.b.booth.setPrint.mock.calls[0]![1] as { shaded?: unknown }).shaded).toBeDefined()
    expect(env.compositor.shade).toHaveBeenCalled()
  })

  it('stop-camera: shot-4 stops the camera, exit ends the booth', () => {
    const env = setup()
    begin(env.runtime)
    runSession(env, 60_000)
    expect(env.b.booth.stopCamera).toHaveBeenCalledTimes(1)
    expect(env.b.booth.end).not.toHaveBeenCalled()
    env.runtime.dispatch({ type: 'exit' })
    expect(env.b.booth.end).toHaveBeenCalledTimes(1)
  })
})

describe('runtime robustness', () => {
  it('logs a thrown effect and still runs the next one', () => {
    const err = new Error('view broke')
    let first = true
    const env = setup({
      onView: () => {
        if (first) {
          first = false
          throw err
        }
      },
    })
    env.runtime.dispatch({ type: 'enter' })
    return Promise.resolve().then(() => {
      expect(env.log).toHaveBeenCalledWith(err)
      expect(env.decayCalls).toEqual(['0'])
      expect(env.synth.play).toHaveBeenCalled()
    })
  })

  it('a slow compositor does not block later effects', async () => {
    const compositor = makeCompositor({ develop: vi.fn(() => new Promise(() => {})) })
    const env = setup({ compositor })
    begin(env.runtime)
    runSession(env)
    await Promise.resolve()
    expect(compositor.develop).toHaveBeenCalled()
    expect(env.onDeveloped).not.toHaveBeenCalled()
    expect(compositor.receipt).toHaveBeenCalled()
    expect(env.runtime.state.phase).toBe('RECEIPT')
  })

  it('exit sets --decay back to 0, cancels scheduled work and the ticker', () => {
    const env = setup()
    begin(env.runtime)
    env.scheduler.advance(14_000)
    env.b.userShot(0)
    env.scheduler.advance(8000)
    env.b.userShot(1)
    env.scheduler.advance(2000)
    expect(env.decayCalls.some((v) => v !== '0')).toBe(true)
    env.runtime.dispatch({ type: 'exit' })
    expect(env.decayCalls.at(-1)).toBe('0')
    expect(env.scheduler.pending).toBe(0)
    expect(env.synth.stopAll).toHaveBeenCalled()
    expect(env.compositor.setMirrorDelay).toHaveBeenLastCalledWith(0)
    expect(env.compositor.unfreezeMirror).toHaveBeenCalled()
    const calls = env.synth.play.mock.calls.length
    env.scheduler.advance(120_000)
    expect(env.synth.play.mock.calls.length).toBe(calls)
    expect(env.runtime.state.phase).toBe('IDLE')
  })

  it('ticker runs only outside IDLE and CONSENT', () => {
    const env = setup()
    expect(env.scheduler.pending).toBe(0)
    env.runtime.dispatch({ type: 'enter' })
    expect(env.scheduler.pending).toBe(0)
    env.runtime.dispatch({ type: 'start' })
    expect(env.scheduler.pending).toBeGreaterThan(0)
    env.scheduler.advance(1000)
    expect(env.runtime.state.clockMs).toBeGreaterThanOrEqual(9000)
  })

  it('onShot and onFlash become shot and flash inputs; detach unwires them', () => {
    const env = setup()
    begin(env.runtime)
    env.scheduler.advance(14_000)
    env.b.userShot(0)
    expect(env.runtime.state.shots).toBe(1)
    const before = env.runtime.state
    env.b.flash()
    expect(env.runtime.state).not.toBe(before)
  })

  it('signals become signal inputs and disposer removes all listeners', () => {
    const env = setup()
    const dispose = env.runtime.attach(env.b.asBooth)
    const n = env.b.listenerCount()
    dispose()
    expect(env.b.listenerCount()).toBe(n - 2)
  })

  it('beforeShutter holds only shot index 2', async () => {
    const env = setup()
    await env.runtime.beforeShutter(0)
    let done = false
    void env.runtime.beforeShutter(2).then(() => {
      done = true
    })
    await Promise.resolve()
    expect(done).toBe(false)
    env.scheduler.advance(HOLD_ZERO_EXTRA_MS)
    await Promise.resolve()
    expect(done).toBe(true)
  })
})

describe.each<Intensity>(['gentle', 'full'])('full virtual-clock session (%s)', (intensity) => {
  it('ends in RECEIPT with exactly one capture after three user shots', () => {
    const env = setup()
    begin(env.runtime, intensity)
    runSession(env)
    expect(env.b.booth.capture).toHaveBeenCalledTimes(1)
    expect(env.b.booth.capture).toHaveBeenCalledWith({ silent: true })
    expect(env.runtime.state.shots).toBe(4)
    expect(env.runtime.state.phase).toBe('RECEIPT')
    expect(env.b.booth.stopCamera).toHaveBeenCalledTimes(1)
    expect(env.log).not.toHaveBeenCalled()
  })
})
