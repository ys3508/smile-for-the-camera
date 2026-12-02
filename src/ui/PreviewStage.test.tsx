import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Booth } from '../booth/index.ts'
import { PreviewStage } from './PreviewStage.tsx'

afterEach(() => vi.restoreAllMocks())

function setup() {
  const calls: Array<[string, unknown[]]> = []
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) =>
      k in t
        ? t[k]
        : (...a: unknown[]) => {
            calls.push([k, a])
            return k === 'getImageData' ? { data: new Uint8ClampedArray(640 * 435 * 4) } : undefined
          },
    set: (t, k: string, v) => ((t[k] = v), true),
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  let frame: ((t: number) => void) | undefined
  vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => {
    frame = cb
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  const video = document.createElement('video')
  Object.defineProperty(video, 'videoWidth', { value: 1280 })
  Object.defineProperty(video, 'videoHeight', { value: 720 })
  Object.defineProperty(video, 'readyState', { value: 4 })
  return { calls, video, booth: { video } as unknown as Booth, tick: (t = 100) => frame?.(t) }
}

describe('PreviewStage', () => {
  it('mounts the video invisibly and draws it mirrored through the pixel filter', () => {
    const t = setup()
    const { container } = render(<PreviewStage booth={t.booth} filter="vintage" />)
    expect(container.querySelector('.preview .video-source video')).toBe(t.video)
    t.tick()
    const names = t.calls.map(([k]) => k)
    expect(t.calls.find(([k]) => k === 'scale')?.[1]).toEqual([-1, 1]) // mirrored
    expect(names).toContain('drawImage')
    expect(names).toContain('getImageData') // pixel filter path, not ctx.filter
    expect(names).toContain('putImageData')
  })

  it('None draws the mirrored image without touching pixels', () => {
    const t = setup()
    render(<PreviewStage booth={t.booth} filter="none" />)
    t.tick()
    const names = t.calls.map(([k]) => k)
    expect(names).toContain('drawImage')
    expect(names).not.toContain('getImageData')
  })

  it('removes the video again on unmount', () => {
    const t = setup()
    const { unmount } = render(<PreviewStage booth={t.booth} filter="bw" />)
    unmount()
    expect(t.video.isConnected).toBe(false)
  })
})
