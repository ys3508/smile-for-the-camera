import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { applyPixels, filterCanvas, parseColor } from './filters.ts'
import { FILTER_IDS } from './types.ts'

const TINT = [236, 217, 226] as const

function flat(w: number, h: number, v: [number, number, number]) {
  const d = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    d[i * 4] = v[0]
    d[i * 4 + 1] = v[1]
    d[i * 4 + 2] = v[2]
    d[i * 4 + 3] = 255
  }
  return d
}
const px = (d: Uint8ClampedArray, w: number, x: number, y: number) => [...d.slice((y * w + x) * 4, (y * w + x) * 4 + 4)]
const mean = (d: Uint8ClampedArray) => {
  let s = 0
  for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]
  return s / (d.length / 4) / 3
}

describe('parseColor', () => {
  it('parses hex and rgb()', () => {
    expect(parseColor('#ecd9e2')).toEqual([236, 217, 226])
    expect(parseColor('#fff')).toEqual([255, 255, 255])
    expect(parseColor('rgb(10, 20, 30)')).toEqual([10, 20, 30])
  })
})

describe('applyPixels', () => {
  it('None leaves pixels unchanged', () => {
    const d = flat(8, 8, [100, 150, 200])
    const copy = d.slice()
    applyPixels(d, 8, 8, 'none', { tint: TINT })
    expect(d).toEqual(copy)
  })

  it('B&W is neutral greyscale with slightly raised contrast', () => {
    const d = new Uint8ClampedArray([200, 100, 50, 255, 60, 60, 60, 255, 220, 220, 220, 255])
    applyPixels(d, 3, 1, 'bw', { tint: TINT })
    for (let i = 0; i < 3; i++) {
      expect(d[i * 4]).toBe(d[i * 4 + 1])
      expect(d[i * 4 + 1]).toBe(d[i * 4 + 2])
    }
    // bright grey gets brighter, dark grey darker
    expect(d[8]).toBeGreaterThan(220)
    expect(d[4]).toBeLessThan(60)
  })

  it('Soft Glow lifts exposure, adds faint pink, and bloom brightens further', () => {
    const base = flat(8, 8, [120, 120, 120])
    const a = base.slice()
    applyPixels(a, 8, 8, 'soft-glow', { tint: TINT })
    expect(mean(a)).toBeGreaterThan(mean(base))
    const [r, , b] = px(a, 8, 3, 3)
    expect(r).toBeGreaterThan(0)
    expect(b).toBeGreaterThan(0)
    const withBloom = base.slice()
    applyPixels(withBloom, 8, 8, 'soft-glow', { tint: TINT, bloom: flat(8, 8, [255, 255, 255]) })
    expect(mean(withBloom)).toBeGreaterThan(mean(a))
  })

  it('Vintage lowers contrast, warms, vignettes the corners, and adds deterministic grain', () => {
    const w = 64
    const h = 64
    const d = flat(w, h, [128, 128, 128])
    applyPixels(d, w, h, 'vintage', { tint: TINT })
    const centre = px(d, w, 32, 32)
    const corner = px(d, w, 0, 0)
    expect(corner[0]).toBeLessThan(centre[0])
    expect(centre[0]).toBeGreaterThan(centre[2]) // warm: red above blue
    const again = flat(w, h, [128, 128, 128])
    applyPixels(again, w, h, 'vintage', { tint: TINT })
    expect(again).toEqual(d) // deterministic
    const values = new Set<number>()
    for (let x = 20; x < 40; x++) values.add(px(d, w, x, 32)[0])
    expect(values.size).toBeGreaterThan(1) // grain varies by pixel
    const hi = flat(2, 2, [240, 240, 240])
    const lo = flat(2, 2, [20, 20, 20])
    applyPixels(hi, 2, 2, 'vintage', { tint: TINT })
    applyPixels(lo, 2, 2, 'vintage', { tint: TINT })
    expect(hi[0]).toBeLessThan(255)
    expect(lo[0]).toBeGreaterThan(20) // lowered contrast: highs down, blacks lifted
  })

  it('every filter keeps alpha and changes nothing for an empty image', () => {
    for (const id of FILTER_IDS) {
      const d = flat(4, 4, [90, 90, 90])
      applyPixels(d, 4, 4, id, { tint: TINT })
      for (let i = 3; i < d.length; i += 4) expect(d[i]).toBe(255)
      expect(() => applyPixels(new Uint8ClampedArray(0), 0, 0, id, { tint: TINT })).not.toThrow()
    }
  })

  it('does not depend on canvas ctx.filter', () => {
    const src = readFileSync('src/booth/filters.ts', 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    expect(src).not.toMatch(/\.filter\s*=/)
  })
})

describe('filterCanvas', () => {
  it('reads, filters and writes back through the canvas', () => {
    const data = flat(4, 4, [200, 100, 50])
    const put: unknown[] = []
    const ctx = {
      getImageData: () => ({ data }),
      putImageData: (img: unknown) => put.push(img),
    }
    const canvas = { width: 4, height: 4, getContext: () => ctx } as unknown as HTMLCanvasElement
    filterCanvas(canvas, 'bw', [255, 255, 255])
    expect(put).toHaveLength(1)
    expect(data[0]).toBe(data[1])
    const none = { width: 4, height: 4, getContext: () => { throw new Error('should not read') } } as unknown as HTMLCanvasElement
    expect(() => filterCanvas(none, 'none', [0, 0, 0])).not.toThrow()
  })
})
