import { describe, expect, it, vi } from 'vitest'
import { FRAME_PAINTERS } from './frames.ts'
import type { Palette } from './palette.ts'
import { testPalette } from './testPalette.ts'
import { CELL_H, CELL_W, cellRect, composeStrip, coverRect, formatDate, STRIP_H, STRIP_W } from './strip.ts'
import { FRAME_IDS } from './types.ts'
import type { Img } from './types.ts'

const palette: Palette = testPalette

function fakeCtx() {
  const calls: Record<string, unknown[][]> = {}
  const target: Record<string, unknown> = {}
  return {
    calls,
    ctx: new Proxy(target, {
      get(t, k: string) {
        if (k === 'measureText') return () => ({ width: 10 })
        if (k in t) return t[k]
        return (...a: unknown[]) => {
          ;(calls[k] ??= []).push(a)
        }
      },
      set(t, k: string, v) {
        t[k] = v
        return true
      },
    }) as unknown as CanvasRenderingContext2D,
  }
}

const img = (id: number, w = 1280, h = 720) => ({ id, width: w, height: h }) as unknown as Img

describe('formatDate', () => {
  it('formats YYYY.MM.DD with zero padding', () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe('2026.01.05')
    expect(formatDate(new Date(2026, 9, 31))).toBe('2026.10.31')
  })
})

describe('coverRect', () => {
  it('crops the wide side of a wide image into a narrower cell', () => {
    const c = coverRect(1280, 720, 520, 360)
    expect(c.sh).toBeCloseTo(720)
    expect(c.sw / c.sh).toBeCloseTo(520 / 360)
    expect(c.sx).toBeCloseTo((1280 - c.sw) / 2)
  })
})

describe('layout', () => {
  it('fits four cells inside the fixed strip', () => {
    expect(cellRect(3).y + CELL_H).toBeLessThan(STRIP_H)
    expect(cellRect(0).x + CELL_W).toBeLessThanOrEqual(STRIP_W)
    expect(cellRect(1).y).toBeGreaterThanOrEqual(cellRect(0).y + CELL_H)
  })
})

describe('composeStrip', () => {
  it('creates a fixed-size canvas and draws the print images in order', () => {
    const { ctx, calls } = fakeCtx()
    let size: [number, number] = [0, 0]
    const prints = [img(0), img(1), img(2), img(3)]
    composeStrip({ prints, frame: 'angel-bat', date: new Date(2026, 9, 31), palette }, (w, h) => {
      size = [w, h]
      return { getContext: () => ctx } as unknown as HTMLCanvasElement
    })
    expect(size).toEqual([STRIP_W, STRIP_H])
    expect(calls.drawImage.map((a) => a[0])).toEqual(prints)
    expect(calls.drawImage.map((a) => a[6])).toEqual([0, 1, 2, 3].map((i) => cellRect(i).y))
    expect(calls.fillText.map((a) => a[0])).toContain('2026.10.31')
  })

  it('rejects anything but four photos or an unknown frame', () => {
    const mk = () => ({ getContext: () => fakeCtx().ctx }) as unknown as HTMLCanvasElement
    expect(() => composeStrip({ prints: [img(0)], frame: 'angel-bat', date: new Date(), palette }, mk)).toThrow(RangeError)
    expect(() =>
      composeStrip({ prints: [img(0), img(1), img(2), img(3)], frame: 'x' as never, date: new Date(), palette }, mk),
    ).toThrow(RangeError)
  })
})

describe('frames', () => {
  it.each(FRAME_IDS)('%s paints with the palette colors only', (id) => {
    const { ctx } = fakeCtx()
    const spy = vi.fn()
    const colors = palette.frames[id]
    const used = new Set<unknown>()
    const wrapped = new Proxy(ctx as unknown as Record<string, unknown>, {
      get: (t, k: string) => (k in t ? t[k] : t[k]),
      set(t, k: string, v) {
        if (k === 'fillStyle' || k === 'strokeStyle') used.add(v)
        t[k] = v
        spy()
        return true
      },
    }) as unknown as CanvasRenderingContext2D
    FRAME_PAINTERS[id](wrapped, { x: 0, y: 0, w: 520, h: 360 }, colors, { date: '2026.10.31', fontPixel: 'fp', fontHand: 'fh' })
    expect(used.size).toBeGreaterThan(0)
    for (const u of used) expect(Object.values(colors)).toContain(u)
  })
})
