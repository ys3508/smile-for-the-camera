import { FRAME_PAINTERS } from './frames.ts'
import type { Palette } from './palette.ts'
import { FRAME_IDS, SHOT_COUNT } from './types.ts'
import type { FrameId, Img } from './types.ts'

/** Fixed export size, independent of screen size. */
export const STRIP_W = 600
export const STRIP_H = 1800
export const CELL_W = 520
export const CELL_H = 360
export const CELL_X = 40
export const CELL_Y0 = 100
export const CELL_GAP = 20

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
  date: Date
  palette: Palette
}

export function composeStrip(
  input: StripInput,
  createCanvas: (w: number, h: number) => HTMLCanvasElement = (w, h) =>
    Object.assign(document.createElement('canvas'), { width: w, height: h }),
): HTMLCanvasElement {
  const { prints, frame, date, palette } = input
  if (prints.length !== SHOT_COUNT) throw new RangeError(`A strip needs exactly ${SHOT_COUNT} photos`)
  if (!FRAME_IDS.includes(frame)) throw new RangeError(`Unknown frame ${String(frame)}`)
  const canvas = createCanvas(STRIP_W, STRIP_H)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')

  ctx.fillStyle = palette.stripBg
  ctx.fillRect(0, 0, STRIP_W, STRIP_H)

  prints.forEach((img, i) => {
    const r = cellRect(i)
    const c = coverRect(img.width, img.height, r.w, r.h)
    ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, r.x, r.y, r.w, r.h)
    FRAME_PAINTERS[frame](ctx, r, palette.frames[frame])
  })

  ctx.fillStyle = palette.stripInk
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold 40px ${palette.font}`
  ctx.fillText('Smile for the Camera', STRIP_W / 2, CELL_Y0 / 2)
  ctx.font = `32px ${palette.font}`
  ctx.fillText(formatDate(date), STRIP_W / 2, STRIP_H - 100)
  return canvas
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
  })
}
