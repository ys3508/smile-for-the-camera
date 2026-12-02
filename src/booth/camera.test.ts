import { describe, expect, it, vi } from 'vitest'
import { CameraError, classifyError, openCamera } from './camera.ts'

function fakeStream(n = 2) {
  const listeners: Record<number, Array<() => void>> = {}
  const tracks = Array.from({ length: n }, (_, i) => ({
    stop: vi.fn(),
    addEventListener: vi.fn((_: string, cb: () => void) => {
      ;(listeners[i] ??= []).push(cb)
    }),
    removeEventListener: vi.fn(),
  }))
  const stream = { getTracks: () => tracks } as unknown as MediaStream
  return { stream, tracks, fire: (i: number) => listeners[i]?.forEach((cb) => cb()) }
}

describe('classifyError', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'no-device'],
    ['OverconstrainedError', 'no-device'],
    ['NotReadableError', 'failed'],
    ['AbortError', 'failed'],
  ])('%s -> %s', (name, kind) => {
    expect(classifyError({ name })).toBe(kind)
  })
  it('handles junk', () => {
    expect(classifyError(null)).toBe('failed')
    expect(classifyError('x')).toBe('failed')
  })
})

describe('openCamera', () => {
  it('requests video only', async () => {
    const f = fakeStream()
    const gum = vi.fn().mockResolvedValue(f.stream)
    await openCamera(gum)
    expect(gum.mock.calls[0][0].audio).toBe(false)
    expect(gum.mock.calls[0][0].video).toBeTruthy()
  })

  it('maps rejection to a CameraError with a kind', async () => {
    const gum = vi.fn().mockRejectedValue({ name: 'NotAllowedError' })
    await expect(openCamera(gum)).rejects.toMatchObject({ kind: 'denied' })
    await expect(openCamera(gum)).rejects.toBeInstanceOf(CameraError)
  })

  it('stop() stops every track and is idempotent', async () => {
    const f = fakeStream(3)
    const cam = await openCamera(() => Promise.resolve(f.stream))
    cam.stop()
    cam.stop()
    for (const t of f.tracks) expect(t.stop).toHaveBeenCalled()
  })

  it('reports an unexpected track end once, not after stop()', async () => {
    const f = fakeStream(1)
    const cam = await openCamera(() => Promise.resolve(f.stream))
    const cb = vi.fn()
    cam.onEnded(cb)
    f.fire(0)
    expect(cb).toHaveBeenCalledTimes(1)
    cam.stop()
    f.fire(0)
    expect(cb).toHaveBeenCalledTimes(1)
  })
})
