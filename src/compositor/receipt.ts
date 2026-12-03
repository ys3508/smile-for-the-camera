import type { Img } from '../booth/index.ts'
import type { CompositorColors } from './types.ts'

export const RECEIPT_W = 360
export const RECEIPT_H = 420

/** A paper-warm receipt with one centred pixel-type line per entry and a dashed rule above and below. */
export function drawReceipt(canvas: HTMLCanvasElement, lines: readonly string[], colors: CompositorColors): Img {
  canvas.width = RECEIPT_W
  canvas.height = RECEIPT_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.fillStyle = colors.paperWarm
  ctx.fillRect(0, 0, RECEIPT_W, RECEIPT_H)

  const topRule = 28
  const bottomRule = RECEIPT_H - 28
  ctx.strokeStyle = colors.greySoft
  ctx.lineWidth = 2
  ctx.setLineDash([8, 6])
  for (const y of [topRule, bottomRule]) {
    ctx.beginPath()
    ctx.moveTo(24, y)
    ctx.lineTo(RECEIPT_W - 24, y)
    ctx.stroke()
  }
  ctx.setLineDash([])

  const area = bottomRule - topRule - 32
  const step = Math.min(30, area / Math.max(1, lines.length))
  const size = Math.max(12, Math.min(18, Math.round(step * 0.7)))
  ctx.fillStyle = colors.plumBlack
  ctx.font = `${size}px ${colors.fontPixel}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const startY = topRule + 16 + step / 2
  lines.forEach((line, i) => ctx.fillText(line, RECEIPT_W / 2, startY + i * step, RECEIPT_W - 48))
  return canvas
}
