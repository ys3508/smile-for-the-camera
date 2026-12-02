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

/** Deterministic paper grain: sparse faint specks, so exports are reproducible. */
function paintGrain(ctx: CanvasRenderingContext2D, color: string) {
  ctx.save()
  ctx.fillStyle = color
  ctx.globalAlpha = 0.06
  let seed = 7
  for (let i = 0; i < 2500; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const x = seed % STRIP_W
    seed = (seed * 1664525 + 1013904223) >>> 0
    ctx.fillRect(x, seed % STRIP_H, 1.5, 1.5)
  }
  ctx.restore()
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
  paintGrain(ctx, palette.stripInk)

  const dateText = formatDate(date)
  const opts = { date: dateText, fontPixel: palette.fontPixel, fontHand: palette.fontHand }
  prints.forEach((img, i) => {
    const r = cellRect(i)
    const c = coverRect(img.width, img.height, r.w, r.h)
    ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, r.x, r.y, r.w, r.h)
    // Sweet Side photo treatment: slight overexposure and a faint pink tint
    ctx.globalAlpha = 0.1
    ctx.fillStyle = palette.photoBloom
    ctx.fillRect(r.x, r.y, r.w, r.h)
    ctx.globalAlpha = 0.14
    ctx.fillStyle = palette.photoTint
    ctx.fillRect(r.x, r.y, r.w, r.h)
    ctx.globalAlpha = 1
    FRAME_PAINTERS[frame](ctx, r, palette.frames[frame], opts)
  })

  ctx.fillStyle = palette.stripInk
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `24px ${palette.fontPixel}`
  ctx.fillText('photo booth', STRIP_W / 2, CELL_Y0 / 2)
  ctx.font = `32px ${palette.fontPixel}`
  ctx.fillText(dateText, STRIP_W / 2, STRIP_H - 110)
  // small outline logo
  ctx.strokeStyle = palette.stripInk
  ctx.lineWidth = 1.5
  ctx.font = `800 30px ${palette.fontDisplay}`
  ctx.strokeText('Smile for the Camera', STRIP_W / 2, STRIP_H - 56)
  return canvas
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
  })
}
