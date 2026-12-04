import { FRAME_PAINTERS, paintFrameTexture } from './frames.ts'
import { bat, blossom, bow, heartPath, pinkPumpkin, sheetGhost } from './motifs.ts'
import { applyLook } from './looks.ts'
import type { Look } from './looks.ts'
import { parseColor } from './palette.ts'
import type { Palette } from './palette.ts'
import { coverRect, formatDate } from './strip.ts'
import type { FrameId, Img } from './types.ts'

export type PhotoLayout = 'strip' | 'grid'
export type CompositionFrame = 'plain' | FrameId
export type StickerShape =
  | 'circle' | 'star' | 'sparkle'
  | 'heart' | 'bow' | 'bat' | 'moon' | 'ghost' | 'pumpkin' | 'blossom'

export interface PlacedSticker {
  id: string
  shape: StickerShape
  /** Normalized composition coordinates. */
  x: number
  y: number
  /** Normalized against the shorter canvas side. */
  size: number
  color: string
  /** Degrees, clockwise. */
  rotation?: number
}

export interface CompositionOptions {
  layout: PhotoLayout
  background: string
  frame: CompositionFrame
  stickers: readonly PlacedSticker[]
  /** Solid outline around each photo when frame is 'plain'. Defaults to the palette's canvas outline. */
  outline?: string
}

export interface CompositionInput {
  prints: readonly Img[]
  filter: Look
  filterAmount: number
  date: Date
  palette: Palette
  options: CompositionOptions
}

export const GRID_W = 1200
export const GRID_H = 1200
export const MEMORY_STRIP_W = 600
export const MEMORY_STRIP_H = 1800

export function compositionSize(layout: PhotoLayout) {
  return layout === 'strip' ? { width: MEMORY_STRIP_W, height: MEMORY_STRIP_H } : { width: GRID_W, height: GRID_H }
}

export function compositionCells(layout: PhotoLayout) {
  if (layout === 'strip') {
    return Array.from({ length: 4 }, (_, i) => ({ x: 50, y: 120 + i * 376, w: 500, h: 340 }))
  }
  return [
    { x: 65, y: 115, w: 520, h: 430 },
    { x: 615, y: 115, w: 520, h: 430 },
    { x: 65, y: 575, w: 520, h: 430 },
    { x: 615, y: 575, w: 520, h: 430 },
  ]
}

function paintPhoto(
  ctx: CanvasRenderingContext2D,
  image: Img,
  rect: { x: number; y: number; w: number; h: number },
  filter: Look,
  amount: number,
  createCanvas: (w: number, h: number) => HTMLCanvasElement,
) {
  const crop = coverRect(image.width, image.height, rect.w, rect.h)
  if (filter === 'none') {
    ctx.drawImage(image, crop.sx, crop.sy, crop.sw, crop.sh, rect.x, rect.y, rect.w, rect.h)
    return
  }
  const scratch = createCanvas(rect.w, rect.h)
  scratch.getContext('2d', { willReadFrequently: true })?.drawImage(
    image,
    crop.sx,
    crop.sy,
    crop.sw,
    crop.sh,
    0,
    0,
    rect.w,
    rect.h,
  )
  applyLook(scratch, filter, amount)
  ctx.drawImage(scratch, rect.x, rect.y)
  scratch.width = 0
  scratch.height = 0
}

function paintStar(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? radius : radius * 0.42
    const px = x + Math.cos(angle) * r
    const py = y + Math.sin(angle) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
}

function paintSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath()
  ctx.moveTo(x, y - radius)
  ctx.quadraticCurveTo(x + radius * 0.18, y - radius * 0.18, x + radius, y)
  ctx.quadraticCurveTo(x + radius * 0.18, y + radius * 0.18, x, y + radius)
  ctx.quadraticCurveTo(x - radius * 0.18, y + radius * 0.18, x - radius, y)
  ctx.quadraticCurveTo(x - radius * 0.18, y - radius * 0.18, x, y - radius)
  ctx.fill()
}

/** Draws one sticker centred on the origin; every shape stays inside `radius` so rotation never grows it. */
function paintSticker(ctx: CanvasRenderingContext2D, shape: StickerShape, radius: number, color: string, ink: string) {
  switch (shape) {
    case 'circle':
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.fill()
      return
    case 'star':
      return paintStar(ctx, 0, 0, radius)
    case 'sparkle':
      return paintSparkle(ctx, 0, 0, radius)
    case 'heart':
      heartPath(ctx, 0, 0.05 * radius, radius / 1.45)
      ctx.fill()
      return
    case 'bow':
      return bow(ctx, 0, 0, radius / 1.25, color, ink)
    case 'bat':
      return bat(ctx, 0, 0.25 * radius, radius / 1.35, color)
    case 'ghost':
      return sheetGhost(ctx, 0, -0.15 * radius, radius / 1.15, color, ink)
    case 'pumpkin':
      return pinkPumpkin(ctx, 0, 0.18 * radius, radius / 1.15, color, ink)
    case 'blossom':
      return blossom(ctx, 0, 0, radius, color, ink)
    case 'moon': {
      // Crescent: the full disc minus an offset disc (the Halloween frame's moon, as a sticker).
      ctx.beginPath()
      ctx.rect(-radius * 2, -radius * 2, radius * 4, radius * 4)
      ctx.arc(radius * 0.42, -radius * 0.3, radius * 0.86, 0, Math.PI * 2)
      ctx.clip('evenodd')
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.fill()
      return
    }
  }
}

/** One deterministic renderer powers both customization preview and downloaded PNG. */
export function composeMemory(
  input: CompositionInput,
  createCanvas: (w: number, h: number) => HTMLCanvasElement = (w, h) =>
    Object.assign(document.createElement('canvas'), { width: w, height: h }),
) {
  if (input.prints.length !== 4) throw new RangeError('A composition needs exactly four photos')
  const { width, height } = compositionSize(input.options.layout)
  const canvas = createCanvas(width, height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  const frameColors = input.options.frame === 'plain' ? null : input.palette.frames[input.options.frame]

  ctx.fillStyle = input.options.background
  ctx.fillRect(0, 0, width, height)
  if (frameColors) paintFrameTexture(ctx, input.options.frame as FrameId, width, height, frameColors)

  const date = formatDate(input.date)
  const opts = { date, fontPixel: input.palette.fontPixel, fontHand: input.palette.fontHand }
  compositionCells(input.options.layout).forEach((rect, index) => {
    paintPhoto(ctx, input.prints[index]!, rect, input.filter, input.filterAmount, createCanvas)
    if (frameColors) FRAME_PAINTERS[input.options.frame as FrameId](ctx, rect, frameColors, opts)
    else {
      ctx.strokeStyle = input.options.outline ?? input.palette.canvasOutline
      ctx.lineWidth = input.options.outline ? Math.max(4, width / 120) : Math.max(2, width / 400)
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h)
    }
  })

  for (const sticker of input.options.stickers) {
    const radius = sticker.size * Math.min(width, height)
    ctx.save()
    ctx.translate(sticker.x * width, sticker.y * height)
    if (sticker.rotation) ctx.rotate((sticker.rotation * Math.PI) / 180)
    ctx.fillStyle = sticker.color
    ctx.shadowColor = input.palette.canvasShadow
    ctx.shadowBlur = radius * 0.16
    paintSticker(ctx, sticker.shape, radius, sticker.color, input.palette.canvasInk)
    ctx.restore()
  }
  // Printed text is the final layer so it stays readable above decoration.
  const [red, green, blue] = parseColor(input.options.background)
  const backgroundLuma = red * 0.299 + green * 0.587 + blue * 0.114
  const ink = frameColors?.ink ?? (backgroundLuma < 120 ? input.palette.canvasLight : input.palette.canvasInk)
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.font = `italic 800 ${input.options.layout === 'strip' ? 34 : 42}px ${input.palette.fontDisplay}`
  ctx.fillText('Smile for the Camera', width / 2, input.options.layout === 'strip' ? 66 : 64)
  ctx.font = `${input.options.layout === 'strip' ? 24 : 28}px ${input.palette.fontPixel}`
  ctx.fillText(date, width / 2, height - 42)
  return canvas
}
