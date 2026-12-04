import { FRAME_PAINTERS, paintFrameTexture } from './frames.ts'
import { applyLook, isLook } from './looks.ts'
import { bat, blossom, bow, butterfly, heartPath, pinkPumpkin, pixelHeart, sheetGhost, starPath } from './motifs.ts'
import type { Palette } from './palette.ts'
import type { Look } from './looks.ts'
import { FRAME_IDS, SHOT_COUNT } from './types.ts'
import type { FrameId, Img } from './types.ts'

/** Fixed export size, independent of screen size. */
export const STRIP_W = 600
export const STRIP_H = 1800
export const CELL_W = 500
export const CELL_H = 340
export const CELL_X = 50
export const CELL_Y0 = 120
export const CELL_GAP = 36

export function cellRect(i: number) {
  return { x: CELL_X, y: CELL_Y0 + i * (CELL_H + CELL_GAP), w: CELL_W, h: CELL_H }
}

export function formatDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`
}

/** Source rectangle that covers the destination with the same aspect ratio. */
export function coverRect(sw: number, sh: number, dw: number, dh: number) {
  const k = Math.max(dw / sw, dh / sh)
  const w = dw / k
  const h = dh / k
  return { sx: (sw - w) / 2, sy: (sh - h) / 2, sw: w, sh: h }
}

export interface StripInput {
  prints: readonly Img[]
  frame: FrameId
  filter: Look
  filterAmount?: number
  date: Date
  palette: Palette
}

/** Deterministic paper specks, so exports are reproducible. */
function paintGrain(ctx: CanvasRenderingContext2D, color: string) {
  ctx.save()
  ctx.fillStyle = color
  ctx.globalAlpha = 0.07
  let seed = 7
  for (let i = 0; i < 2500; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const x = seed % STRIP_W
    seed = (seed * 1664525 + 1013904223) >>> 0
    ctx.fillRect(x, seed % STRIP_H, 1.5, 1.5)
  }
  ctx.restore()
}

/** A few stickers that match the frame, kept in the header and footer, never over a photo. */
function paintStickers(ctx: CanvasRenderingContext2D, frame: FrameId, c: Palette['frames'][FrameId]) {
  const fy = CELL_Y0 + 4 * CELL_H + 3 * CELL_GAP // top of the footer
  const hy = 60 // header centre
  const f1 = fy + 100
  const f2 = fy + 150
  ctx.save()
  if (frame === 'doodle') {
    ctx.fillStyle = c.a
    heartPath(ctx, 70, hy, 16)
    ctx.fill()
    bow(ctx, 530, hy, 16, c.b, c.a)
    ctx.strokeStyle = c.a
    ctx.lineWidth = 2
    starPath(ctx, 90, f1, 14)
    ctx.stroke()
    ctx.fillStyle = c.b
    heartPath(ctx, 510, f1, 12)
    ctx.fill()
    starPath(ctx, 300, f2, 10)
    ctx.fill()
  } else if (frame === 'ribbon') {
    bow(ctx, 72, hy, 18, c.a, c.ink)
    blossom(ctx, 530, hy, 18, c.a, c.b)
    butterfly(ctx, 90, f1, 16, c.c, c.ink, 0.75)
    blossom(ctx, 510, f1, 14, c.b, c.a)
    bow(ctx, 300, f2, 12, c.a, c.ink)
  } else if (frame === 'diary') {
    pixelHeart(ctx, 52, hy - 12, 4, c.c)
    pixelHeart(ctx, 520, hy - 12, 4, c.a)
    pixelHeart(ctx, 70, f1 - 12, 4, c.ink)
    pixelHeart(ctx, 502, f1 - 12, 3, c.ink)
    ctx.fillStyle = c.ink
    ctx.fillRect(292, f2 - 6, 16, 12)
  } else {
    sheetGhost(ctx, 72, hy - 8, 20, c.b, c.ink)
    pinkPumpkin(ctx, 530, hy, 18, c.a, c.ink)
    bat(ctx, 90, f1, 12, c.ink)
    bow(ctx, 510, f1, 14, c.a, c.ink)
    bat(ctx, 300, f2, 9, c.ink)
  }
  ctx.restore()
}

export function composeStrip(
  input: StripInput,
  createCanvas: (w: number, h: number) => HTMLCanvasElement = (w, h) =>
    Object.assign(document.createElement('canvas'), { width: w, height: h }),
): HTMLCanvasElement {
  const { prints, frame, filter, filterAmount = 1, date, palette } = input
  if (prints.length !== SHOT_COUNT) throw new RangeError(`A strip needs exactly ${SHOT_COUNT} photos`)
  if (!FRAME_IDS.includes(frame)) throw new RangeError(`Unknown frame ${String(frame)}`)
  if (!isLook(filter)) throw new RangeError(`Unknown look ${String(filter)}`)
  const canvas = createCanvas(STRIP_W, STRIP_H)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  const c = palette.frames[frame]

  // Paper, texture and grain in the frame's palette carry through the whole strip.
  ctx.fillStyle = c.bg
  ctx.fillRect(0, 0, STRIP_W, STRIP_H)
  paintFrameTexture(ctx, frame, STRIP_W, STRIP_H, c)
  paintGrain(ctx, c.ink)

  const dateText = formatDate(date)
  const opts = { date: dateText, fontPixel: palette.fontPixel, fontHand: palette.fontHand }
  prints.forEach((img, i) => {
    const r = cellRect(i)
    const cv = coverRect(img.width, img.height, r.w, r.h)
    if (filter === 'none') {
      ctx.drawImage(img, cv.sx, cv.sy, cv.sw, cv.sh, r.x, r.y, r.w, r.h)
    } else {
      // Same Photoditor look as the live preview, run on a cell-sized scratch canvas.
      const scratch = createCanvas(r.w, r.h)
      scratch
        .getContext('2d', { willReadFrequently: true })
        ?.drawImage(img, cv.sx, cv.sy, cv.sw, cv.sh, 0, 0, r.w, r.h)
      applyLook(scratch, filter, filterAmount)
      ctx.drawImage(scratch, 0, 0, r.w, r.h, r.x, r.y, r.w, r.h)
      scratch.width = 0
      scratch.height = 0
    }
    FRAME_PAINTERS[frame](ctx, r, c, opts)
    // small shot number above the photo
    ctx.fillStyle = c.ink
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `20px ${palette.fontPixel}`
    ctx.fillText(String(i + 1).padStart(2, '0'), r.x, r.y - 10)
  })

  // logo in filled Display serif (never outlined at this size), then the date in Pixel type
  ctx.fillStyle = c.ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `italic 800 36px ${palette.fontDisplay}`
  ctx.fillText('Smile for the Camera', STRIP_W / 2, 66)
  const footerTop = CELL_Y0 + 4 * CELL_H + 3 * CELL_GAP
  ctx.font = `30px ${palette.fontPixel}`
  ctx.fillText(dateText, STRIP_W / 2, footerTop + 70)
  ctx.font = `16px ${palette.fontPixel}`
  ctx.fillText('A LITTLE PHOTO STUDIO', STRIP_W / 2, footerTop + 104)
  paintStickers(ctx, frame, c)
  return canvas
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
  })
}
