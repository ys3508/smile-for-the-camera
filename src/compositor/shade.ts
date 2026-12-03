import { parseColor } from '../booth/index.ts'
import type { Img } from '../booth/index.ts'
import type { Depth } from './types.ts'

/** Circle centre and radius as fractions of the frame. They depend on depth only. */
export const SHADE_SHAPES: Record<Depth, { cx: number; cy: number; r: number }> = {
  1: { cx: 0.88, cy: 0.16, r: 0.09 },
  2: { cx: 0.7, cy: 0.36, r: 0.2 },
  3: { cx: 0.5, cy: 0.5, r: 0.38 },
}

/** Deterministic noise in [0, 1) from a pixel position. */
export function grainAt(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return ((h >>> 0) % 1000) / 1000
}

/** Draws `source` cover-fit into a w x h canvas. */
export function drawCover(ctx: CanvasRenderingContext2D, source: Img, w: number, h: number): void {
  const sw = source.width || w
  const sh = source.height || h
  const k = Math.max(w / sw, h / sh)
  const dw = sw * k
  const dh = sh * k
  ctx.drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh)
}

/**
 * Paints the shade onto `out`: a plain dark circle, blurred by drawing it small and scaling it up
 * (no `ctx.filter`), with position-hashed grain on the soft edge. No facial features.
 */
export function drawShade(
  out: CanvasRenderingContext2D,
  makeCanvas: () => HTMLCanvasElement,
  w: number,
  h: number,
  depth: Depth,
  color: string,
): void {
  const shape = SHADE_SHAPES[depth]
  const scale = 8
  const sw = Math.max(1, Math.round(w / scale))
  const sh = Math.max(1, Math.round(h / scale))
  const small = makeCanvas()
  small.width = sw
  small.height = sh
  const sctx = small.getContext('2d')
  const layer = makeCanvas()
  layer.width = w
  layer.height = h
  const lctx = layer.getContext('2d', { willReadFrequently: true })
  if (!sctx || !lctx) return

  const m = Math.min(w, h)
  sctx.fillStyle = color
  sctx.beginPath()
  sctx.arc(shape.cx * sw, shape.cy * sh, (shape.r * m) / scale, 0, Math.PI * 2)
  sctx.fill()
  lctx.imageSmoothingEnabled = true
  lctx.drawImage(small, 0, 0, w, h)

  // Grain: perturb the alpha of the soft edge pixels only.
  const img = lctx.getImageData(0, 0, w, h)
  if (img?.data) {
    const d = img.data
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4 + 3
        const a = d[i]
        if (a > 0 && a < 255) d[i] = Math.max(0, Math.min(255, a + (grainAt(x, y) - 0.5) * 120))
      }
    }
    // Make sure the colour channels are exactly the shade colour under the edge alpha.
    const [r, g, b] = parseColor(color)
    for (let p = 0; p < d.length; p += 4) {
      if (d[p + 3] > 0) {
        d[p] = r
        d[p + 1] = g
        d[p + 2] = b
      }
    }
    lctx.putImageData(img, 0, 0)
  }
  out.drawImage(layer, 0, 0)
  small.width = small.height = layer.width = layer.height = 0
}
