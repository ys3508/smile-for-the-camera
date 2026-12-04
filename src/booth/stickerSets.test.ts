import { describe, expect, it } from 'vitest'
import { compositionCells, compositionSize } from './composition.ts'
import type { PhotoLayout } from './composition.ts'
import { arrangeStickerSet, edgeSpot, STICKER_DEFAULT_WIDTH, stickerSizeFor, stickerWidthShare } from './stickerSets.ts'

const ITEMS = [{ shape: 'bow', color: '#f00' }, { shape: 'heart', color: '#0f0' }] as const

function inPhoto(layout: PhotoLayout, x: number, y: number) {
  const { width, height } = compositionSize(layout)
  const cells = compositionCells(layout)
  const index = cells.findIndex((c) => x * width >= c.x && x * width <= c.x + c.w && y * height >= c.y && y * height <= c.y + c.h)
  const c = cells[index]!
  return { index, px: (x * width - c.x) / c.w, py: (y * height - c.y) / c.h, cell: c }
}

describe('sticker sets', () => {
  for (const layout of ['strip', 'grid'] as const) {
    it(`decorates every ${layout} photo with 3–5 stickers on corners and edges only`, () => {
      for (const seed of [1, 7, 42, 9001, 123456]) {
        const placed = arrangeStickerSet([...ITEMS], layout, seed)
        const perPhoto = [0, 0, 0, 0]
        const { width, height } = compositionSize(layout)
        for (const sticker of placed) {
          const { index, px, py, cell } = inPhoto(layout, sticker.x, sticker.y)
          expect(index).toBeGreaterThanOrEqual(0)
          perPhoto[index]! += 1
          // The whole sticker (its radius) stays out of the centre 60% box.
          const r = sticker.size * Math.min(width, height)
          const rx = r / cell.w
          const ry = r / cell.h
          const overlapsCentre = px + rx > 0.2 && px - rx < 0.8 && py + ry > 0.2 && py - ry < 0.8
          expect(overlapsCentre).toBe(false)
          expect(Math.abs(sticker.rotation ?? 0)).toBeLessThanOrEqual(15)
          const share = stickerWidthShare(layout, sticker.size)
          expect(share).toBeGreaterThanOrEqual(0.1 - 1e-9)
          expect(share).toBeLessThanOrEqual(0.14 + 1e-9)
        }
        for (const count of perPhoto) {
          expect(count).toBeGreaterThanOrEqual(3)
          expect(count).toBeLessThanOrEqual(5)
        }
      }
    })
  }

  it('is deterministic per seed, differs between photos and between seeds', () => {
    const a = arrangeStickerSet([...ITEMS], 'strip', 5)
    expect(arrangeStickerSet([...ITEMS], 'strip', 5)).toEqual(a)
    expect(arrangeStickerSet([...ITEMS], 'strip', 6)).not.toEqual(a)
    const local = (photo: number) => a.filter((s) => inPhoto('strip', s.x, s.y).index === photo).map((s) => { const p = inPhoto('strip', s.x, s.y); return `${p.px.toFixed(3)},${p.py.toFixed(3)},${s.rotation}` }).join(';')
    expect(new Set([0, 1, 2, 3].map(local)).size).toBeGreaterThan(1)
  })

  it('returns nothing for the None set', () => {
    expect(arrangeStickerSet([], 'grid', 3)).toEqual([])
  })

  it('puts a single sticker on an edge at the default size', () => {
    for (const layout of ['strip', 'grid'] as const) {
      for (let i = 0; i < 12; i++) {
        const spot = edgeSpot(layout, i)
        const { px, py } = inPhoto(layout, spot.x, spot.y)
        expect(px < 0.2 || px > 0.8 || py < 0.2 || py > 0.8).toBe(true)
      }
      expect(stickerWidthShare(layout, stickerSizeFor(layout, STICKER_DEFAULT_WIDTH))).toBeCloseTo(STICKER_DEFAULT_WIDTH)
    }
  })
})
