import type { FrameId } from './types.ts'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
export interface FrameColors {
  main: string
  accent: string
}
export type FramePainter = (ctx: CanvasRenderingContext2D, r: Rect, c: FrameColors) => void

export const FRAME_LABELS: Record<FrameId, string> = {
  pumpkin: 'Pumpkin',
  bat: 'Bat',
  ghost: 'Ghost',
}

function border(ctx: CanvasRenderingContext2D, r: Rect, color: string, width: number) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.strokeRect(r.x + width / 2, r.y + width / 2, r.w - width, r.h - width)
}

function pumpkin(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, c: FrameColors) {
  ctx.fillStyle = c.accent
  ctx.strokeStyle = c.main
  ctx.lineWidth = Math.max(2, s / 10)
  ctx.beginPath()
  ctx.ellipse(x, y, s, s * 0.8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x, y - s * 0.8)
  ctx.lineTo(x + s * 0.15, y - s * 1.15)
  ctx.stroke()
}

function bat(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, c: FrameColors) {
  ctx.fillStyle = c.accent
  ctx.beginPath()
  ctx.moveTo(x, y - s * 0.3)
  ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.9, x + s * 1.3, y - s * 0.4)
  ctx.quadraticCurveTo(x + s * 0.9, y, x + s * 0.8, y + s * 0.4)
  ctx.quadraticCurveTo(x + s * 0.4, y + s * 0.1, x, y + s * 0.4)
  ctx.quadraticCurveTo(x - s * 0.4, y + s * 0.1, x - s * 0.8, y + s * 0.4)
  ctx.quadraticCurveTo(x - s * 0.9, y, x - s * 1.3, y - s * 0.4)
  ctx.quadraticCurveTo(x - s * 0.5, y - s * 0.9, x, y - s * 0.3)
  ctx.closePath()
  ctx.fill()
}

function ghost(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, c: FrameColors) {
  ctx.fillStyle = c.accent
  ctx.strokeStyle = c.main
  ctx.lineWidth = Math.max(2, s / 10)
  ctx.beginPath()
  ctx.moveTo(x - s * 0.7, y + s)
  ctx.lineTo(x - s * 0.7, y)
  ctx.arc(x, y, s * 0.7, Math.PI, 0)
  ctx.lineTo(x + s * 0.7, y + s)
  ctx.lineTo(x + s * 0.35, y + s * 0.8)
  ctx.lineTo(x, y + s)
  ctx.lineTo(x - s * 0.35, y + s * 0.8)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
}

type Motif = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number, c: FrameColors) => void

function corners(motif: Motif): FramePainter {
  return (ctx, r, c) => {
    const s = Math.min(r.w, r.h) * 0.09
    ctx.save()
    border(ctx, r, c.main, Math.max(6, s * 0.35))
    const inset = s * 1.6
    motif(ctx, r.x + inset, r.y + inset, s, c)
    motif(ctx, r.x + r.w - inset, r.y + r.h - inset, s, c)
    ctx.restore()
  }
}

const scalloped: FramePainter = (ctx, r, c) => {
  ctx.save()
  const bw = Math.max(6, Math.min(r.w, r.h) * 0.03)
  border(ctx, r, c.main, bw)
  ctx.fillStyle = c.main
  const rad = bw * 1.4
  for (let x = r.x + rad; x < r.x + r.w; x += rad * 2.2) {
    ctx.beginPath()
    ctx.arc(x, r.y + bw, rad, 0, Math.PI)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, r.y + r.h - bw, rad, Math.PI, 0)
    ctx.fill()
  }
  const s = Math.min(r.w, r.h) * 0.09
  pumpkin(ctx, r.x + s * 1.6, r.y + s * 1.6, s, c)
  pumpkin(ctx, r.x + r.w - s * 1.6, r.y + r.h - s * 1.6, s, c)
  ctx.restore()
}

export const FRAME_PAINTERS: Record<FrameId, FramePainter> = {
  pumpkin: scalloped,
  bat: corners(bat),
  ghost: corners(ghost),
}
