import { afterEach, describe, expect, it, vi } from 'vitest'
import fc from 'fast-check'
import { createBooth } from './booth.ts'
import type { BoothDeps } from './booth.ts'
import type { Synth } from '../audio/synth.ts'
import { testPalette } from './testPalette.ts'

function setup(over: Partial<BoothDeps> = {}) {
  const trackListeners: Array<() => void> = []
  const tracks = [1, 2].map(() => ({
    stop: vi.fn(),
    addEventListener: vi.fn((_: string, cb: () => void) => trackListeners.push(cb)),
    removeEventListener: vi.fn(),
  }))
  const stream = { getTracks: () => tracks } as unknown as MediaStream
  const video = {
    srcObject: null as MediaStream | null,
    play: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn(),
  } as unknown as HTMLVideoElement
  const synth: Synth = {
    unlock: vi.fn(),
    shutter: vi.fn(),
    tick: vi.fn(),
    printerStep: vi.fn(),
    play: vi.fn(),
    stopAll: vi.fn(),
    setCap: vi.fn(),
    setMuted: vi.fn(),
    muted: false,
    close: vi.fn(),
  }
  let n = 0
  const bitmaps: ImageBitmap[] = []
  const grab = vi.fn(async () => {
    const b = { id: n++, close: vi.fn() } as unknown as ImageBitmap
    bitmaps.push(b)
    return b
  })
  const sleeps: number[] = []
  const sleep = vi.fn(async (ms: number, signal: AbortSignal) => {
    if (signal.aborted) throw new DOMException('x', 'AbortError')
    sleeps.push(ms)
  })
  const booth = createBooth({
    getUserMedia: () => Promise.resolve(stream),
    createVideo: () => video,
    synth,
    grab,
    sleep,
    ...over,
  })
  const stopped = () => tracks.every((t) => t.stop.mock.calls.length > 0)
  return { booth, tracks, trackListeners, video, synth, grab, sleeps, bitmaps, stopped }
}

describe('booth', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('start() opens the camera, attaches the stream and becomes ready', async () => {
    const t = setup()
    await t.booth.start()
    expect(t.booth.state.phase).toBe('ready')
    expect(t.video.srcObject).not.toBeNull()
    expect(t.synth.unlock).toHaveBeenCalled()
  })

  it('maps camera errors to state and rejects', async () => {
    const t = setup({ getUserMedia: () => Promise.reject({ name: 'NotAllowedError' }) })
    await expect(t.booth.start()).rejects.toMatchObject({ kind: 'denied' })
    expect(t.booth.state).toMatchObject({ phase: 'error', error: 'denied' })
  })

  it('can retry after an error', async () => {
    let fail = true
    const t = setup({
      getUserMedia: () =>
        fail ? Promise.reject({ name: 'NotFoundError' }) : Promise.resolve({ getTracks: () => [] } as unknown as MediaStream),
    })
    await expect(t.booth.start()).rejects.toBeTruthy()
    expect(t.booth.state.error).toBe('no-device')
    fail = false
    await t.booth.start()
    expect(t.booth.state.phase).toBe('ready')
  })

  it('runSequence takes exactly four shots in order with 3-2-1 steps, then stops the camera', async () => {
    const t = setup()
    await t.booth.start()
    const seen: Array<[number, ImageBitmap]> = []
    t.booth.onShot((i, b) => seen.push([i, b]))
    const counts: Array<number | null> = []
    t.booth.onChange((s) => counts.push(s.countdown))
    let flashes = 0
    t.booth.onFlash(() => flashes++)
    await t.booth.runSequence()
    expect(t.booth.state.shots).toHaveLength(4)
    expect(t.booth.state.phase).toBe('done')
    expect(seen.map(([i]) => i)).toEqual([0, 1, 2, 3])
    expect(seen.map(([, b]) => b)).toEqual(t.bitmaps)
    expect(flashes).toBe(4)
    expect(t.synth.shutter).toHaveBeenCalledTimes(4)
    expect(t.synth.tick).not.toHaveBeenCalled()
    expect(counts.filter((c) => c !== null)).toEqual([3, 2, 1, 3, 2, 1, 3, 2, 1, 3, 2, 1])
    // 12 countdown steps of 700 ms, three 1000 ms fade gaps, then 900 ms showing the full tray.
    expect(t.sleeps.filter((ms) => ms === 700)).toHaveLength(12)
    expect(t.sleeps.filter((ms) => ms === 1000)).toHaveLength(3)
    expect(t.sleeps.filter((ms) => ms === 900)).toHaveLength(1)
    expect(t.sleeps.reduce((sum, ms) => sum + ms, 0)).toBe(12_300)
    expect(t.stopped()).toBe(true)
  })

  it('skips the final tray delay under reduced motion', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const t = setup()
    await t.booth.start()
    await t.booth.runSequence()
    expect(t.sleeps).not.toContain(900)
    expect(t.booth.state.phase).toBe('done')
  })

  it('retake counts down once, replaces only one shot, and emits onShot', async () => {
    const t = setup()
    await t.booth.start()
    await t.booth.runSequence()
    const original = [...t.booth.state.shots]
    const onShot = vi.fn()
    t.booth.onShot(onShot)
    await t.booth.retake(1)
    expect(t.booth.state.phase).toBe('done')
    expect(t.booth.state.shots).toHaveLength(4)
    expect(t.booth.state.shots[0]).toBe(original[0])
    expect(t.booth.state.shots[1].captured).toBe(t.bitmaps[4])
    expect(t.booth.state.shots[2]).toBe(original[2])
    expect(t.booth.state.shots[3]).toBe(original[3])
    expect(original[1].captured.close).toHaveBeenCalled()
    expect(onShot).toHaveBeenCalledWith(1, t.bitmaps[4])
    expect(t.video.play).toHaveBeenCalledTimes(2)
    expect(t.sleeps.slice(-4)).toEqual([700, 700, 700, 900])
  })

  it('retake validates the index and requires a completed session', async () => {
    const t = setup()
    await t.booth.start()
    await expect(t.booth.retake(0)).rejects.toThrow()
    await t.booth.runSequence()
    await expect(t.booth.retake(-1)).rejects.toThrow(RangeError)
    await expect(t.booth.retake(4)).rejects.toThrow(RangeError)
  })

  it('rejects a fifth capture and never grabs a fifth frame', async () => {
    const t = setup()
    await t.booth.start()
    for (let i = 0; i < 4; i++) await t.booth.capture()
    await expect(t.booth.capture()).rejects.toThrow()
    expect(t.grab).toHaveBeenCalledTimes(4)
    expect(t.booth.state.shots).toHaveLength(4)
  })

  it('refuses concurrent captures', async () => {
    const t = setup()
    await t.booth.start()
    const results = await Promise.allSettled([t.booth.capture(), t.booth.capture(), t.booth.capture()])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(t.booth.state.shots).toHaveLength(1)
  })

  it('capture() before start or after end() rejects', async () => {
    const t = setup()
    await expect(t.booth.capture()).rejects.toThrow()
    await t.booth.start()
    t.booth.end()
    await expect(t.booth.capture()).rejects.toThrow()
  })

  it('end() stops every track, clears the video, and is idempotent', async () => {
    const t = setup()
    await t.booth.start()
    await t.booth.capture()
    t.booth.end()
    t.booth.end()
    expect(t.stopped()).toBe(true)
    expect(t.video.srcObject).toBeNull()
    expect(t.booth.state.phase).toBe('ended')
    expect(t.bitmaps[0].close).toHaveBeenCalled()
  })

  it('end() aborts a running sequence', async () => {
    const t = setup()
    await t.booth.start()
    const p = t.booth.runSequence()
    t.booth.end()
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
    expect(t.booth.state.shots.length).toBeLessThan(4)
    expect(t.stopped()).toBe(true)
  })

  it('end() during start() still stops the tracks', async () => {
    let resolve!: (s: MediaStream) => void
    const t = setup({ getUserMedia: () => new Promise((r) => (resolve = r)) })
    const p = t.booth.start()
    t.booth.end()
    resolve({ getTracks: () => t.tracks } as unknown as MediaStream)
    await expect(p).rejects.toBeTruthy()
    expect(t.stopped()).toBe(true)
  })

  it('unplugged camera shows the error state and releases tracks', async () => {
    const t = setup()
    await t.booth.start()
    t.trackListeners[0]()
    expect(t.booth.state).toMatchObject({ phase: 'error', error: 'no-device' })
    expect(t.stopped()).toBe(true)
  })

  it('a failed grab does not consume a shot', async () => {
    let fail = true
    const t = setup({
      grab: async () => {
        if (fail) throw new Error('x')
        return { close: vi.fn() } as unknown as ImageBitmap
      },
    })
    await t.booth.start()
    await expect(t.booth.capture()).rejects.toThrow()
    expect(t.booth.state.shots).toHaveLength(0)
    expect(t.booth.state.phase).toBe('ready')
    fail = false
    await t.booth.capture()
    expect(t.booth.state.shots).toHaveLength(1)
  })

  it('setThumbnail/setPrint change one field, never emit onShot, and validate the index', async () => {
    const t = setup()
    await t.booth.start()
    const b = await t.booth.capture()
    const onShot = vi.fn()
    t.booth.onShot(onShot)
    const a = { a: 1 } as unknown as HTMLCanvasElement
    const c = { c: 1 } as unknown as HTMLCanvasElement
    t.booth.setThumbnail(0, a)
    expect(t.booth.state.shots[0]).toMatchObject({ captured: b, thumb: a, print: b })
    t.booth.setPrint(0, c)
    expect(t.booth.state.shots[0]).toMatchObject({ captured: b, thumb: a, print: c })
    expect(onShot).not.toHaveBeenCalled()
    expect(t.booth.state.shots).toHaveLength(1)
    expect(() => t.booth.setThumbnail(1, a)).toThrow(RangeError)
    expect(() => t.booth.setPrint(-1, a)).toThrow(RangeError)
  })

  it('a throwing onShot listener does not break capture; unsubscribe works', async () => {
    const t = setup()
    await t.booth.start()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const good = vi.fn()
    t.booth.onShot(() => {
      throw new Error('bad')
    })
    const off = t.booth.onShot(good)
    await t.booth.capture()
    off()
    await t.booth.capture()
    expect(good).toHaveBeenCalledTimes(1)
    expect(t.booth.state.shots).toHaveLength(2)
  })

  it('locks the frame once shooting starts', async () => {
    const t = setup()
    await t.booth.start()
    t.booth.setFrame('diary')
    await t.booth.capture()
    t.booth.setFrame('ribbon')
    expect(t.booth.state.frame).toBe('diary')
    expect(() => t.booth.setFrame('x' as never)).toThrow(RangeError)
  })

  describe('options and camera state', () => {
    it('runSequence({ upTo }) stops after upTo shots, keeps the camera, and pauses only between shots', async () => {
      const t = setup()
      await t.booth.start()
      await t.booth.runSequence({ upTo: 3 })
      expect(t.booth.state.shots).toHaveLength(3)
      expect(t.booth.state.phase).toBe('ready')
      expect(t.stopped()).toBe(false)
      expect(t.booth.cameraLive).toBe(true)
      // 9 count steps + 2 gaps, no gap after the last shot.
      expect(t.sleeps).toHaveLength(11)
    })

    it('runSequence rejects an invalid upTo with RangeError', async () => {
      const t = setup()
      await t.booth.start()
      for (const bad of [0, 5, 1.5, NaN, -1]) {
        await expect(t.booth.runSequence({ upTo: bad })).rejects.toThrow(RangeError)
      }
      expect(t.grab).not.toHaveBeenCalled()
    })

    it('beforeShutter runs after the last count and before the shutter, with the shot index', async () => {
      const t = setup()
      await t.booth.start()
      const order: string[] = []
      ;(t.synth.shutter as ReturnType<typeof vi.fn>).mockImplementation(() => order.push('shutter'))
      const beforeShutter = vi.fn(async (i: number) => void order.push(`before${i}`))
      await t.booth.runSequence({ upTo: 2, beforeShutter })
      expect(beforeShutter.mock.calls.map((c) => c[0])).toEqual([0, 1])
      expect(order).toEqual(['before0', 'shutter', 'before1', 'shutter'])
    })

    it('onCountdown observes each step without adding a pause or changing capture order', async () => {
      const t = setup()
      await t.booth.start()
      const onCountdown = vi.fn()
      await t.booth.runSequence({ upTo: 3, countStepMs: 500, onCountdown })
      expect(onCountdown.mock.calls).toEqual([
        [0, 3], [0, 2], [0, 1],
        [1, 3], [1, 2], [1, 1],
        [2, 3], [2, 2], [2, 1],
      ])
      expect(t.booth.state.shots).toHaveLength(3)
      expect(t.sleeps.filter((ms) => ms === 500)).toHaveLength(9)
    })

    it.each([1500, 3000, 4500] as const)('honors the %d ms session timer for all first-three countdown steps', async (timerMs) => {
      const t = setup()
      await t.booth.start()
      const step = timerMs / 3
      await t.booth.runSequence({ upTo: 3, countStepMs: step })
      expect(t.sleeps).toEqual([
        step, step, step, 1000,
        step, step, step, 1000,
        step, step, step,
      ])
      expect(t.booth.state.shots).toHaveLength(3)
      expect(t.booth.cameraLive).toBe(true)
    })

    it('end() aborts a pending beforeShutter', async () => {
      const t = setup()
      await t.booth.start()
      const p = t.booth.runSequence({ beforeShutter: () => new Promise<void>(() => {}) })
      await vi.waitFor(() => expect(t.sleeps).toHaveLength(3))
      await Promise.resolve()
      t.booth.end()
      await expect(p).rejects.toMatchObject({ name: 'AbortError' })
      expect(t.booth.state.shots).toHaveLength(0)
    })

    it('capture({ silent }) skips only the shutter sound', async () => {
      const t = setup()
      await t.booth.start()
      const onShot = vi.fn()
      const onFlash = vi.fn()
      t.booth.onShot(onShot)
      t.booth.onFlash(onFlash)
      await t.booth.capture({ silent: true })
      expect(t.synth.shutter).not.toHaveBeenCalled()
      expect(onShot).toHaveBeenCalledTimes(1)
      expect(onFlash).toHaveBeenCalledTimes(1)
      await t.booth.capture()
      expect(t.synth.shutter).toHaveBeenCalledTimes(1)
    })

    it('releases the camera only when the fourth shot lands, including a silent one', async () => {
      const t = setup()
      await t.booth.start()
      await t.booth.runSequence({ upTo: 3 })
      expect(t.stopped()).toBe(false)
      await t.booth.capture({ silent: true })
      expect(t.booth.state.shots).toHaveLength(4)
      expect(t.stopped()).toBe(true)
      expect(t.booth.cameraLive).toBe(false)
    })

    it('stopCamera() stops every track, flips cameraLive, and is idempotent', async () => {
      const t = setup()
      expect(t.booth.cameraLive).toBe(false)
      await t.booth.start()
      expect(t.booth.cameraLive).toBe(true)
      t.booth.stopCamera()
      t.booth.stopCamera()
      expect(t.booth.cameraLive).toBe(false)
      expect(t.stopped()).toBe(true)
      expect(t.booth.state.phase).toBe('ready')
    })
  })

  it('buildStrip prints the print images, not the thumbnails, and needs four shots', async () => {
    const t = setup({
      palette: () => testPalette,
    })
    const drawn: unknown[] = []
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (tg, k: string) => (k === 'measureText' ? () => ({ width: 10 }) : k in tg ? tg[k] : (...a: unknown[]) => { if (k === 'drawImage') drawn.push(a[0]) }),
      set: (tg, k: string, v) => ((tg[k] = v), true),
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(new Blob(['x'], { type: 'image/png' })))
    await t.booth.start()
    t.booth.setFilter('none') // draw the originals directly, so the drawn images can be compared
    await expect(t.booth.buildStrip()).rejects.toThrow(RangeError)
    for (let i = 0; i < 4; i++) await t.booth.capture()
    const thumb = { width: 10, height: 10, tag: 'thumb' } as unknown as HTMLCanvasElement
    const print = { width: 10, height: 10, tag: 'print' } as unknown as HTMLCanvasElement
    t.booth.setThumbnail(1, thumb)
    t.booth.setPrint(2, print)
    const blob = await t.booth.buildStrip()
    expect(blob.type).toBe('image/png')
    expect(drawn).toHaveLength(4)
    expect(drawn).toContain(print)
    expect(drawn).not.toContain(thumb)
  })
})

describe('runSequence upTo property', () => {
  // Feature: horror-director, Property 35: runSequence({ upTo }) stops at exactly upTo shots
  // **Validates: Requirements 14.4**
  it('stops at exactly upTo shots and keeps the camera unless upTo is 4', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), async (upTo) => {
        const t = setup()
        await t.booth.start()
        await t.booth.runSequence({ upTo })
        expect(t.booth.state.shots).toHaveLength(upTo)
        if (upTo < 4) {
          expect(t.stopped()).toBe(false)
          expect(t.booth.cameraLive).toBe(true)
        }
      }),
      { numRuns: 100 },
    )
  })
})

describe('camera liveness property', () => {
  // Feature: horror-director, Property 36: The camera stays live from shot 3 to shot 4, then releases
  // **Validates: Requirements 14.5, 14.6**
  it('keeps every track live until the final capture resolves, then stops them all', async () => {
    await fc.assert(
      fc.asyncProperty(fc.boolean(), async (silent) => {
        let anyStoppedAtGrab = false
        let calls = 0
        let probe: () => boolean = () => false
        const t = setup({
          grab: async () => {
            calls++
            anyStoppedAtGrab ||= probe()
            return { id: calls, close: vi.fn() } as unknown as ImageBitmap
          },
        })
        probe = () => t.tracks.some((tr) => tr.stop.mock.calls.length > 0)
        await t.booth.start()
        await t.booth.runSequence({ upTo: 3 })
        expect(probe()).toBe(false)
        expect(t.booth.cameraLive).toBe(true)
        await t.booth.capture({ silent })
        expect(calls).toBe(4)
        expect(anyStoppedAtGrab).toBe(false)
        expect(t.tracks.every((tr) => tr.stop.mock.calls.length > 0)).toBe(true)
        expect(t.booth.cameraLive).toBe(false)
      }),
      { numRuns: 100 },
    )
  })
})

describe('cameraLive property', () => {
  // Feature: horror-director, Property 37: cameraLive is false only once every track is stopped
  // **Validates: Requirements 15.3**
  it('is false only after every track has been stopped', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), async (n) => {
        const tracks = Array.from({ length: n }, () => ({
          stop: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }))
        const stream = { getTracks: () => tracks } as unknown as MediaStream
        const t = setup({ getUserMedia: () => Promise.resolve(stream) })
        await t.booth.start()
        expect(t.booth.cameraLive).toBe(true)
        expect(tracks.every((tr) => tr.stop.mock.calls.length === 0)).toBe(true)
        t.booth.stopCamera()
        expect(t.booth.cameraLive).toBe(false)
        expect(tracks.every((tr) => tr.stop.mock.calls.length > 0)).toBe(true)
        t.booth.stopCamera()
        expect(t.booth.cameraLive).toBe(false)
      }),
      { numRuns: 100 },
    )
  })
})
