import { describe, expect, it } from 'vitest'
import { CELL_H, CELL_W, cellRect, composeStrip, coverRect, formatDate, STRIP_H, STRIP_W } from './strip.ts'
import { testPalette } from './testPalette.ts'
import { FRAME_IDS } from './types.ts'
import type { Img } from './types.ts'

/** A canvas whose 2D context records calls and assignments. */
function fakeCanvas(w: number, h: number) {
  const calls: Array<[string, unknown[]]> = []
  const props: Record<string, unknown> = {}
  const texts: Array<{ text: string; font: string; fill: unknown }> = []
  const ctx = new Proxy(props, {
    get(t, k: string) {
      if (k === 'measureText') return () => ({ width: 10 })
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(w * h * 4) })
      if (k in t) return t[k]
      return (...a: unknown[]) => {
        calls.push([k, a])
        if (k === 'fillText') texts.push({ text: String(a[0]), font: String(t.font), fill: t.fillStyle })
      }
    },
    set(t, k: string, v) {
      t[k] = v
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  const contextCalls: unknown[][] = []
  const canvas = {
    width: w,
    height: h,
    getContext: (...args: unknown[]) => {
      contextCalls.push(args)
      return ctx
    },
  } as unknown as HTMLCanvasElement
  return { canvas, calls, texts, contextCalls }
}

const img = (id: number, w = 1280, h = 720) => ({ id, width: w, height: h }) as unknown as Img
const prints = [img(0), img(1), img(2), img(3)]
const date = new Date(2026, 9, 31)

function compose(over: Partial<Parameters<typeof composeStrip>[0]> = {}) {
  const made: Array<ReturnType<typeof fakeCanvas>> = []
  const out = composeStrip({ prints, frame: 'ribbon', filter: 'none', date, palette: testPalette, ...over }, (w, h) => {
    const f = fakeCanvas(w, h)
    made.push(f)
    return f.canvas
  })
  return { out, made, main: made[0] }
}

describe('formatDate', () => {
  it('formats YYYY.MM.DD with zero padding', () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe('2026.01.05')
    expect(formatDate(new Date(2026, 9, 31))).toBe('2026.10.31')
  })
})

describe('coverRect', () => {
  it('crops the wide side of a wide image into a narrower cell', () => {
    const c = coverRect(1280, 720, 500, 340)
    expect(c.sh).toBeCloseTo(720)
    expect(c.sw / c.sh).toBeCloseTo(500 / 340)
    expect(c.sx).toBeCloseTo((1280 - c.sw) / 2)
  })
})

describe('layout', () => {
  it('fits four cells with gaps for shot numbers, above a footer', () => {
    expect(cellRect(3).y + CELL_H).toBeLessThan(STRIP_H - 150)
    expect(cellRect(0).x + CELL_W).toBeLessThanOrEqual(STRIP_W)
    expect(cellRect(1).y - (cellRect(0).y + CELL_H)).toBeGreaterThanOrEqual(30)
  })
})

describe('composeStrip', () => {
  it('creates a fixed-size canvas and draws the print images in order', () => {
    const { main } = compose()
    expect([main.canvas.width, main.canvas.height]).toEqual([STRIP_W, STRIP_H])
    const drawn = main.calls.filter(([k]) => k === 'drawImage')
    expect(drawn.map(([, a]) => a[0])).toEqual(prints)
    expect(drawn.map(([, a]) => a[6])).toEqual([0, 1, 2, 3].map((i) => cellRect(i).y))
  })

  it('prints shot numbers 01-04, the date, and a filled logo (no stroked text)', () => {
    const { main } = compose({ frame: 'doodle' })
    const t = main.texts.map((x) => x.text)
    for (const n of ['01', '02', '03', '04']) expect(t).toContain(n)
    expect(t).toContain('2026.10.31')
    expect(t).toContain('Smile for the Camera')
    expect(main.calls.some(([k]) => k === 'strokeText')).toBe(false)
    const logo = main.texts.find((x) => x.text === 'Smile for the Camera')!
    expect(logo.font).toMatch(/italic 800 \d+px fd/)
    expect(Number(/(\d+)px/.exec(logo.font)![1])).toBeGreaterThanOrEqual(24)
    expect(main.texts.find((x) => x.text === '2026.10.31')!.font).toMatch(/fp$/)
  })

  it.each(FRAME_IDS)('%s carries its own palette through the whole strip', (id) => {
    const { main } = compose({ frame: id })
    const bg = testPalette.frames[id].bg
    const fills = main.calls.filter(([k]) => k === 'fillRect')
    expect(fills.length).toBeGreaterThan(0)
    // first fill is the full-size paper in the frame's background color
    expect(fills[0][1]).toEqual([0, 0, STRIP_W, STRIP_H])
    const allText = main.texts.map((x) => x.fill)
    expect(allText).toContain(testPalette.frames[id].ink)
    expect(bg).toBe(`bg${FRAME_IDS.indexOf(id) + 1}`)
  })

  it('applies the chosen filter to each photo through a cell-sized scratch canvas', () => {
    const { made, main } = compose({ filter: 'filter:japanese-sakura' })
    const scratch = made.slice(1)
    expect(scratch).toHaveLength(4)
    for (const s of scratch) expect([s.canvas.width, s.canvas.height]).toEqual([0, 0]) // released after use
    const drawn = main.calls.filter(([k]) => k === 'drawImage').map(([, a]) => a[0])
    expect(drawn).toEqual(scratch.map((s) => s.canvas))
    for (const s of scratch) {
      expect(s.contextCalls[0]).toEqual(['2d', { willReadFrequently: true }])
    }
  })

  it('Original draws directly and curated filter and effect ids are accepted', () => {
    const { made } = compose({ filter: 'none' })
    expect(made).toHaveLength(1)
    expect(() => compose({ filter: 'filter:japanese-sakura' })).not.toThrow()
    expect(() => compose({ filter: 'effect:vhs' })).not.toThrow()
  })

  it('rejects anything but four photos, or an unknown frame or filter', () => {
    expect(() => compose({ prints: [img(0)] })).toThrow(RangeError)
    expect(() => compose({ frame: 'x' as never })).toThrow(RangeError)
    expect(() => compose({ filter: 'x' as never })).toThrow(RangeError)
  })
})
