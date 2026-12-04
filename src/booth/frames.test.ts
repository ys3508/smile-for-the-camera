import { describe, expect, it } from 'vitest'
import { FRAME_LABELS, FRAME_PAINTERS } from './frames.ts'
import type { Rect } from './frames.ts'
import { testPalette } from './testPalette.ts'
import { FRAME_IDS } from './types.ts'

/**
 * Records the geometry a painter draws. Paths and rect outlines are checked point by point, filled rects,
 * arcs and ellipses by bounding box, and text by an estimated box. Nothing may enter the centre 60% x 60%.
 */
function record(paint: (ctx: CanvasRenderingContext2D) => void) {
  const pts: Array<[number, number]> = []
  const boxes: Array<[number, number, number, number]> = []
  const colors = new Set<unknown>()
  const props: Record<string, unknown> = { font: '10px x', textAlign: 'left', textBaseline: 'alphabetic' }
  let drawn = 0
  const ctx = new Proxy(props, {
    get(t, k: string) {
      if (k in t) return t[k]
      return (...a: number[]) => {
        drawn++
        switch (k) {
          case 'moveTo':
          case 'lineTo':
            pts.push([a[0], a[1]])
            break
          case 'quadraticCurveTo':
            pts.push([a[0], a[1]], [a[2], a[3]])
            break
          case 'bezierCurveTo':
            pts.push([a[0], a[1]], [a[2], a[3]], [a[4], a[5]])
            break
          case 'rect':
          case 'strokeRect':
            pts.push([a[0], a[1]], [a[0] + a[2], a[1]], [a[0], a[1] + a[3]], [a[0] + a[2], a[1] + a[3]])
            break
          case 'fillRect':
            boxes.push([a[0], a[1], a[0] + a[2], a[1] + a[3]])
            break
          case 'arc':
            boxes.push([a[0] - a[2], a[1] - a[2], a[0] + a[2], a[1] + a[2]])
            break
          case 'ellipse':
            boxes.push([a[0] - a[2], a[1] - a[3], a[0] + a[2], a[1] + a[3]])
            break
          case 'fillText': {
            const text = String(a[0])
            const x = a[1] as number
            const y = a[2] as number
            const fs = Number(/(\d+(?:\.\d+)?)px/.exec(String(t.font))?.[1] ?? 10)
            const w = text.length * fs * 0.6
            const x0 = t.textAlign === 'right' ? x - w : t.textAlign === 'center' ? x - w / 2 : x
            const [y0, y1] = t.textBaseline === 'middle' ? [y - fs / 2, y + fs / 2] : [y - fs, y]
            boxes.push([x0, y0, x0 + w, y1])
            break
          }
        }
      }
    },
    set(t, k: string, v) {
      t[k] = v
      if (k === 'fillStyle' || k === 'strokeStyle') colors.add(v)
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  paint(ctx)
  return { pts, boxes, colors, drawn }
}

const OPTS = { date: '2026.10.31', fontPixel: 'fp', fontHand: 'fh' }
const RECTS: Array<[string, Rect]> = [
  ['reference 520x360', { x: 0, y: 0, w: 520, h: 360 }],
  ['strip cell 500x340 offset', { x: 50, y: 120, w: 500, h: 340 }],
  ['preview 640x435', { x: 0, y: 0, w: 640, h: 435 }],
  ['swatch 208x144', { x: 0, y: 0, w: 208, h: 144 }],
]

describe('frames', () => {
  it('registers the four original and two seasonal frames', () => {
    expect(FRAME_IDS).toEqual(['doodle', 'ribbon', 'diary', 'nightmare', 'christmas', 'halloween'])
    expect(Object.values(FRAME_LABELS)).toEqual(['Doodle Purikura', 'Ribbon Scrapbook', 'Digital Diary', 'Sweet Nightmare', 'Christmas Keepsake', 'Moonlit Halloween'])
  })

  describe.each(FRAME_IDS)('%s', (id) => {
    it.each(RECTS)('draws nothing inside the centre 60%% of the photo (%s)', (_name, r) => {
      const { pts, boxes, drawn } = record((ctx) => FRAME_PAINTERS[id](ctx, r, testPalette.frames[id], OPTS))
      expect(drawn).toBeGreaterThan(20)
      const x0 = r.x + 0.2 * r.w + 0.5
      const x1 = r.x + 0.8 * r.w - 0.5
      const y0 = r.y + 0.2 * r.h + 0.5
      const y1 = r.y + 0.8 * r.h - 0.5
      const inside = pts.filter(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1)
      expect(inside).toEqual([])
      const overlapping = boxes.filter(([a, b, c, d]) => a < x1 && c > x0 && b < y1 && d > y0)
      expect(overlapping).toEqual([])
    })

    it('uses only its own palette', () => {
      const own = Object.values(testPalette.frames[id])
      const { colors } = record((ctx) => FRAME_PAINTERS[id](ctx, RECTS[0][1], testPalette.frames[id], OPTS))
      for (const c of colors) expect(own).toContain(c)
      expect(colors.size).toBeGreaterThanOrEqual(3) // not just a border colour
    })
  })

  it('every frame draws a different mix of shapes, not only a different border colour', () => {
    const sigs = FRAME_IDS.map((id) => {
      const { pts, boxes, drawn } = record((ctx) => FRAME_PAINTERS[id](ctx, RECTS[0][1], testPalette.frames[id], OPTS))
      return `${drawn}/${pts.length}/${boxes.length}`
    })
    expect(new Set(sigs).size).toBe(FRAME_IDS.length)
  })
})
