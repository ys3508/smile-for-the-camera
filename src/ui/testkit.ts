import { vi } from 'vitest'
import { createBooth } from '../booth/index.ts'
import type { BoothDeps } from '../booth/index.ts'
import type { Synth } from '../audio/synth.ts'

/** A real booth wired to fake camera, audio and timers, for UI tests. */
export function makeTestBooth(over: Partial<BoothDeps> = {}) {
  const trackListeners: Array<() => void> = []
  const tracks = [1, 2].map(() => ({
    stop: vi.fn(),
    addEventListener: vi.fn((_: string, cb: () => void) => trackListeners.push(cb)),
    removeEventListener: vi.fn(),
  }))
  const stream = { getTracks: () => tracks } as unknown as MediaStream
  const video = document.createElement('video')
  Object.defineProperty(video, 'srcObject', { value: null, writable: true })
  video.play = vi.fn().mockResolvedValue(undefined)
  video.pause = vi.fn()
  const synth: Synth = { unlock: vi.fn(), shutter: vi.fn(), tick: vi.fn(), setMuted: vi.fn(), muted: false, close: vi.fn() }
  let n = 0
  const grab = vi.fn(async () => ({ id: n++, width: 640, height: 480, close: vi.fn() }) as unknown as ImageBitmap)
  const sleep = vi.fn(async (_ms: number, signal: AbortSignal) => {
    if (signal.aborted) throw new DOMException('x', 'AbortError')
    await Promise.resolve()
  })
  const getUserMedia = vi.fn(() => Promise.resolve(stream))
  const make = () =>
    createBooth({
      getUserMedia,
      createVideo: () => video,
      synth,
      grab,
      sleep,
      palette: () => ({
        stripBg: 'a',
        stripInk: 'b',
        font: 'f',
        frames: { pumpkin: { main: 'm', accent: 'a' }, bat: { main: 'm', accent: 'a' }, ghost: { main: 'm', accent: 'a' } },
      }),
      ...over,
    })
  const stopped = () => tracks.every((t) => t.stop.mock.calls.length > 0)
  return { make, stream, tracks, trackListeners, video, synth, grab, getUserMedia, stopped }
}
