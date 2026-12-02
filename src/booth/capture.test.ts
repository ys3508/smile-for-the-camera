import { describe, expect, it, vi } from 'vitest'
import { fitSize, grabFrame } from './capture.ts'
import { COUNT_STEP_MS, FADE_IN_MS, FADE_OUT_MS, FADE_PEAK, MIN_FADE_GAP_MS } from './timing.ts'

describe('fade timing (safety-privacy.md)', () => {
  it('fades are at least 200 ms, peak below 1, at most one change per second', () => {
    expect(FADE_IN_MS).toBeGreaterThanOrEqual(200)
    expect(FADE_OUT_MS).toBeGreaterThanOrEqual(200)
    expect(FADE_PEAK).toBeLessThan(1)
    expect(MIN_FADE_GAP_MS).toBeGreaterThanOrEqual(1000)
    expect(COUNT_STEP_MS).toBe(1000)
  })
})

describe('fitSize', () => {
  it('keeps small sizes', () => expect(fitSize(640, 480)).toEqual({ w: 640, h: 480 }))
  it('caps the long edge at 1280', () => {
    expect(fitSize(3840, 2160)).toEqual({ w: 1280, h: 720 })
    expect(fitSize(2160, 3840)).toEqual({ w: 720, h: 1280 })
  })
})

describe('grabFrame', () => {
  it('draws mirrored and returns the bitmap', async () => {
    const ctx = { save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(), drawImage: vi.fn() }
    const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement
    const bitmap = {} as ImageBitmap
    const video = { videoWidth: 640, videoHeight: 480 } as HTMLVideoElement
    const out = await grabFrame(video, {
      createCanvas: (w, h) => Object.assign(canvas, { width: w, height: h }),
      createBitmap: () => Promise.resolve(bitmap),
    })
    expect(out).toBe(bitmap)
    expect(ctx.translate).toHaveBeenCalledWith(640, 0)
    expect(ctx.scale).toHaveBeenCalledWith(-1, 1)
    expect(ctx.drawImage).toHaveBeenCalledWith(video, 0, 0, 640, 480)
  })
  it('rejects when the video has no frame', async () => {
    await expect(grabFrame({ videoWidth: 0, videoHeight: 0 } as HTMLVideoElement)).rejects.toThrow()
  })
})
