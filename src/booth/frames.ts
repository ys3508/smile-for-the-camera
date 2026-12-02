import type { FrameColors } from './palette.ts'
import type { FrameId } from './types.ts'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
export interface FrameOpts {
  /** Pixel-type date stamp text (Angel Bat). */
  date: string
  fontPixel: string
  fontHand: string
}
export type { FrameColors }
export type FramePainter = (ctx: CanvasRenderingContext2D, r: Rect, c: FrameColors, o: FrameOpts) => void

export const FRAME_LABELS: Record<FrameId, string> = {
  lace: 'Lace & Ribbon',
  'angel-bat': 'Angel Bat',
  scrapbook: 'Scrapbook',
}

type Ctx = CanvasRenderingContext2D

/** Scale factor so the same drawing works on a 520x360 strip cell and a small swatch. */
const unit = (r: Rect) => Math.min(r.w / 520, r.h / 360)

function heart(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(x, y + s * 0.9)
  ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.0, x, y - s * 0.3)
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.0, x + s * 1.4, y - s * 0.1, x, y + s * 0.9)
  ctx.closePath()
}

function star(ctx: Ctx, x: number, y: number, R: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? R : R * 0.45
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad)
  }
  ctx.closePath()
}

function bow(ctx: Ctx, x: number, y: number, s: number, fill: string, ink: string) {
  ctx.fillStyle = fill
  ctx.strokeStyle = ink
  ctx.lineWidth = Math.max(1, s / 9)
  for (const d of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + d * s * 0.9, y - s * 0.9, x + d * s * 1.2, y)
    ctx.quadraticCurveTo(x + d * s * 0.9, y + s * 0.9, x, y)
    ctx.fill()
    ctx.stroke()
  }
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.arc(x, y, s * 0.25, 0, Math.PI * 2)
  ctx.fill()
}

function bat(ctx: Ctx, x: number, y: number, s: number, fill: string) {
  ctx.fillStyle = fill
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

/** Lace & Ribbon: black lace border, pink bows at corners, X-stitch line. */
const lace: FramePainter = (ctx, r, c) => {
  const u = unit(r)
  ctx.save()
  ctx.strokeStyle = c.ink
  ctx.lineWidth = Math.max(2, 8 * u)
  ctx.strokeRect(r.x + 4 * u, r.y + 4 * u, r.w - 8 * u, r.h - 8 * u)
  // scalloped lace edge, hanging inside the border
  ctx.lineWidth = Math.max(1, 2 * u)
  const step = 18 * u
  for (let x = r.x + 12 * u; x < r.x + r.w - 10 * u; x += step) {
    ctx.beginPath()
    ctx.arc(x, r.y + 8 * u, 8 * u, 0, Math.PI)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, r.y + r.h - 8 * u, 8 * u, Math.PI, 0)
    ctx.stroke()
  }
  for (let y = r.y + 12 * u; y < r.y + r.h - 10 * u; y += step) {
    ctx.beginPath()
    ctx.arc(r.x + 8 * u, y, 8 * u, -Math.PI / 2, Math.PI / 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(r.x + r.w - 8 * u, y, 8 * u, Math.PI / 2, -Math.PI / 2)
    ctx.stroke()
  }
  // X-stitch line
  ctx.strokeStyle = c.pink
  ctx.lineWidth = Math.max(1, 2 * u)
  const x0 = r.x + 26 * u
  const x1 = r.x + r.w - 26 * u
  const y0 = r.y + 26 * u
  const y1 = r.y + r.h - 26 * u
  const k = 4 * u
  for (let x = x0; x < x1; x += 12 * u) {
    for (const y of [y0, y1]) {
      ctx.beginPath()
      ctx.moveTo(x - k, y - k)
      ctx.lineTo(x + k, y + k)
      ctx.moveTo(x + k, y - k)
      ctx.lineTo(x - k, y + k)
      ctx.stroke()
    }
  }
  for (let y = y0; y < y1; y += 12 * u) {
    for (const x of [x0, x1]) {
      ctx.beginPath()
      ctx.moveTo(x - k, y - k)
      ctx.lineTo(x + k, y + k)
      ctx.moveTo(x + k, y - k)
      ctx.lineTo(x - k, y + k)
      ctx.stroke()
    }
  }
  for (const [bx, by] of [
    [r.x + 30 * u, r.y + 30 * u],
    [r.x + r.w - 30 * u, r.y + 30 * u],
    [r.x + 30 * u, r.y + r.h - 30 * u],
    [r.x + r.w - 30 * u, r.y + r.h - 30 * u],
  ]) {
    bow(ctx, bx, by, 18 * u, c.pink, c.ink)
  }
  ctx.restore()
}

/** Angel Bat: dot-matrix wings behind the photo, halo above, tiny bats, pixel date stamp. */
const angelBat: FramePainter = (ctx, r, c, o) => {
  const u = unit(r)
  ctx.save()
  // wings sit in the margin beside the photo, so they read as behind it
  const d = 5.5 * u
  const cy = r.y + r.h / 2
  ctx.fillStyle = c.accent
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? r.x - 3 * u : r.x + r.w + 3 * u
    for (let i = 0; i < 6; i++) {
      const half = (r.h * 0.42 * (1 - (i / 7) ** 2)) / 1
      for (let y = -half; y <= half; y += d) {
        // feather gaps: every third dot in the outer columns is missing
        if (i > 3 && Math.round(y / d) % 3 === 0) continue
        ctx.beginPath()
        ctx.arc(x0 + side * (i * d + 2 * u), cy + y - (i * d) / 2, Math.max(1, 1.7 * u), 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  ctx.strokeStyle = c.main
  ctx.lineWidth = Math.max(2, 3 * u)
  ctx.strokeRect(r.x + 1.5 * u, r.y + 1.5 * u, r.w - 3 * u, r.h - 3 * u)
  // halo
  ctx.strokeStyle = c.accent
  ctx.lineWidth = Math.max(2, 5 * u)
  ctx.beginPath()
  ctx.ellipse(r.x + r.w / 2, r.y + 4 * u, 44 * u, 10 * u, 0, 0, Math.PI * 2)
  ctx.stroke()
  // tiny bats
  bat(ctx, r.x + 34 * u, r.y + 38 * u, 9 * u, c.ink)
  bat(ctx, r.x + r.w - 40 * u, r.y + 56 * u, 7 * u, c.ink)
  bat(ctx, r.x + 60 * u, r.y + 70 * u, 5 * u, c.ink)
  // pixel date stamp
  if (o.date) {
    const fs = Math.max(8, 20 * u)
    ctx.font = `${fs}px ${o.fontPixel}`
    ctx.textAlign = 'right'
    ctx.textBaseline = 'alphabetic'
    const pad = 6 * u
    const w = ctx.measureText(o.date).width
    ctx.globalAlpha = 0.8
    ctx.fillStyle = c.paper
    ctx.fillRect(r.x + r.w - w - pad * 3, r.y + r.h - fs - pad * 2.5, w + pad * 2, fs + pad * 1.5)
    ctx.globalAlpha = 1
    ctx.fillStyle = c.ink
    ctx.fillText(o.date, r.x + r.w - pad * 2, r.y + r.h - pad * 2.5 - 2 * u)
  }
  ctx.restore()
}

/** Scrapbook: torn paper edge, tape, crayon hearts and stars, one kaomoji caption in Hand type. */
const scrapbook: FramePainter = (ctx, r, c, o) => {
  const u = unit(r)
  ctx.save()
  ctx.strokeStyle = c.paper
  ctx.lineWidth = Math.max(3, 14 * u)
  ctx.strokeRect(r.x + 5 * u, r.y + 5 * u, r.w - 10 * u, r.h - 10 * u)
  // torn bottom edge
  ctx.fillStyle = c.paper
  ctx.beginPath()
  ctx.moveTo(r.x, r.y + r.h)
  for (let i = 0, x = r.x; x <= r.x + r.w; i++, x += 9 * u) {
    ctx.lineTo(x, r.y + r.h - (14 + 8 * Math.sin(i * 2.1) + 5 * Math.sin(i * 0.7)) * u)
  }
  ctx.lineTo(r.x + r.w, r.y + r.h)
  ctx.closePath()
  ctx.fill()
  // tape pieces
  ctx.fillStyle = c.accent
  ctx.globalAlpha = 0.85
  for (const [tx, ty, rot] of [
    [r.x + 40 * u, r.y + 8 * u, -0.5],
    [r.x + r.w - 40 * u, r.y + 8 * u, 0.5],
  ]) {
    ctx.save()
    ctx.translate(tx, ty)
    ctx.rotate(rot)
    ctx.fillRect(-30 * u, -9 * u, 60 * u, 18 * u)
    ctx.restore()
  }
  ctx.globalAlpha = 1
  // crayon hearts and stars
  ctx.strokeStyle = c.marker
  ctx.lineWidth = Math.max(1.5, 3 * u)
  ctx.lineCap = 'round'
  heart(ctx, r.x + r.w - 44 * u, r.y + 70 * u, 16 * u)
  ctx.stroke()
  heart(ctx, r.x + 34 * u, r.y + 110 * u, 9 * u)
  ctx.stroke()
  star(ctx, r.x + r.w - 34 * u, r.y + r.h - 70 * u, 14 * u)
  ctx.stroke()
  star(ctx, r.x + 54 * u, r.y + 58 * u, 8 * u)
  ctx.stroke()
  // kaomoji caption
  ctx.fillStyle = c.ink
  ctx.font = `${Math.max(8, 26 * u)}px ${o.fontHand}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('(>ᴗ<)', r.x + 18 * u, r.y + r.h - 8 * u)
  ctx.restore()
}

export const FRAME_PAINTERS: Record<FrameId, FramePainter> = {
  lace,
  'angel-bat': angelBat,
  scrapbook,
}
