import { describe, expect, it, vi } from 'vitest'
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
    expect(counts.filter((c) => c !== null)).toEqual([3, 2, 1, 3, 2, 1, 3, 2, 1, 3, 2, 1])
    // 12 countdown steps of 1000 ms, plus 3 gaps of >= 1000 ms between shots.
    expect(t.sleeps.filter((ms) => ms === 1000)).toHaveLength(15)
    expect(t.stopped()).toBe(true)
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
