import type { FilterId } from './types.ts'

/**
 * Photo filters. One pure, pixel-based implementation serves the live preview, the tray and the strip, so what
 * you see is what you get. It deliberately avoids canvas `ctx.filter` (missing in older Safari).
 * Grain is a hash of the pixel position, so output is deterministic and the preview does not flicker.
 */

export type RGB = readonly [number, number, number]

export interface FilterOptions {
  /** Faint tint mixed into Soft Glow. */
  tint: RGB
  /** Blurred copy of the same pixels (RGBA), used for Soft Glow bloom. Optional. */
  bloom?: Uint8ClampedArray
}

export function parseColor(input: string): RGB {
  const s = input.trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s)
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(s)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  return [255, 255, 255]
}

/** Deterministic noise in [-1, 1] from a pixel position. */
function hash(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return ((h >>> 0) % 2001) / 1000 - 1
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v)

export function applyPixels(data: Uint8ClampedArray, w: number, h: number, id: FilterId, opts: FilterOptions): void {
  if (id === 'none') return
  const [tr, tg, tb] = opts.tint
  const bloom = opts.bloom
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      let r = data[i]
      let g = data[i + 1]
      let b = data[i + 2]
      if (id === 'bw') {
        const l = 0.299 * r + 0.587 * g + 0.114 * b
        const v = (l - 128) * 1.1 + 128
        r = g = b = v
      } else if (id === 'soft-glow') {
        if (bloom) {
          // screen the blurred copy back in at about 28%
          r += (255 - r) * (bloom[i] / 255) * 0.28
          g += (255 - g) * (bloom[i + 1] / 255) * 0.28
          b += (255 - b) * (bloom[i + 2] / 255) * 0.28
        }
        // lifted exposure, slightly lower contrast, 8% pink tint
        r = ((r - 128) * 0.94 + 128) * 1.04 + 8
        g = ((g - 128) * 0.94 + 128) * 1.04 + 8
        b = ((b - 128) * 0.94 + 128) * 1.04 + 8
        r = r * 0.92 + tr * 0.08
        g = g * 0.92 + tg * 0.08
        b = b * 0.92 + tb * 0.08
      } else if (id === 'vintage') {
        // warm fade: lowered contrast, lifted blacks, warm channel gains
        r = ((r - 128) * 0.85 + 128 + 10) * 1.05
        g = ((g - 128) * 0.85 + 128 + 8) * 1.0
        b = ((b - 128) * 0.85 + 128 + 4) * 0.9
        // light grain
        const n = hash(x, y) * 6
        r += n
        g += n
        b += n
        // soft vignette, up to 28% at the corners
        const dx = (x / w - 0.5) * 2
        const dy = (y / h - 0.5) * 2
        const d2 = (dx * dx + dy * dy) / 2
        const k = 1 - 0.28 * Math.pow(d2, 1.5)
        r *= k
        g *= k
        b *= k
      }
      data[i] = clamp(r)
      data[i + 1] = clamp(g)
      data[i + 2] = clamp(b)
    }
  }
}

/** Blurred copy made by drawing the canvas small and back, which is cheap and works in every browser. */
function blurredData(canvas: HTMLCanvasElement): Uint8ClampedArray | undefined {
  if (typeof document === 'undefined') return undefined
  const w = canvas.width
  const h = canvas.height
  const sw = Math.max(1, Math.round(w / 8))
  const sh = Math.max(1, Math.round(h / 8))
  const small = document.createElement('canvas')
  small.width = sw
  small.height = sh
  const sctx = small.getContext('2d')
  const big = document.createElement('canvas')
  big.width = w
  big.height = h
  const bctx = big.getContext('2d', { willReadFrequently: true })
  if (!sctx || !bctx) return undefined
  sctx.drawImage(canvas, 0, 0, sw, sh)
  bctx.imageSmoothingEnabled = true
  bctx.drawImage(small, 0, 0, w, h)
  const out = bctx.getImageData(0, 0, w, h).data
  small.width = small.height = big.width = big.height = 0
  return out
}

/** Apply a filter to a canvas in place. */
export function filterCanvas(canvas: HTMLCanvasElement, id: FilterId, tint: RGB): void {
  if (id === 'none' || !canvas.width || !canvas.height) return
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  if (!img?.data) return
  const bloom = id === 'soft-glow' ? blurredData(canvas) : undefined
  applyPixels(img.data, canvas.width, canvas.height, id, { tint, bloom })
  ctx.putImageData(img, 0, 0)
}
