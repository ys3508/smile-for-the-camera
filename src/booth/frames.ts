import { bat, blossom, bow, butterfly, heartPath, pinkPumpkin, px, sheetGhost, starPath, tape, web } from './motifs.ts'
import type { FrameColors } from './palette.ts'
import type { FrameId } from './types.ts'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
export interface FrameOpts {
  /** Pixel-type date stamp text (Digital Diary). */
  date: string
  fontPixel: string
  fontHand: string
}
export type { FrameColors }
export type FramePainter = (ctx: CanvasRenderingContext2D, r: Rect, c: FrameColors, o: FrameOpts) => void

export const FRAME_LABELS: Record<FrameId, string> = {
  doodle: 'Doodle Purikura',
  ribbon: 'Ribbon Scrapbook',
  diary: 'Digital Diary',
  nightmare: 'Sweet Nightmare',
  christmas: 'Christmas Keepsake',
  halloween: 'Moonlit Halloween',
}

type Ctx = CanvasRenderingContext2D

/**
 * Scale factor so one drawing works on a strip cell, the live preview and a small swatch.
 * Reference size is 520 x 360. In these units the free ring is 72u tall (top and bottom) and 104u wide
 * (left and right), so every decoration stays within 70u of the top or bottom edge, or within 100u of a side.
 * Nothing is drawn inside the centre 60% by 60%.
 */
const unit = (r: Rect) => Math.min(r.w / 520, r.h / 360)

/** Fill the ring between the outer rect and a rect inset by t. */
function ring(ctx: Ctx, r: Rect, t: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.rect(r.x, r.y, r.w, r.h)
  ctx.rect(r.x + t, r.y + t, r.w - 2 * t, r.h - 2 * t)
  ctx.fill('evenodd')
}

/** Doodle Purikura: plum border, marker-pink doodles (hearts, bows, stars, lace scallops, wings, ♡, kaomoji). */
const doodle: FramePainter = (ctx, r, c, o) => {
  const u = unit(r)
  const T = 22 * u
  ctx.save()
  ring(ctx, r, T, c.bg)
  // sparse polka dots on the bezel
  ctx.globalAlpha = 0.4
  ctx.fillStyle = c.c
  for (let x = r.x + 8 * u; x < r.x + r.w - 4 * u; x += 14 * u) {
    for (const y of [r.y + T * 0.5, r.y + r.h - T * 0.5]) {
      ctx.beginPath()
      ctx.arc(x, y, 1.4 * u, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  for (let y = r.y + 22 * u; y < r.y + r.h - 22 * u; y += 14 * u) {
    for (const x of [r.x + T * 0.5, r.x + r.w - T * 0.5]) {
      ctx.beginPath()
      ctx.arc(x, y, 1.4 * u, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
  // dashed marker line along the inner edge
  ctx.strokeStyle = c.a
  ctx.lineWidth = Math.max(1, 2 * u)
  ctx.setLineDash([8 * u, 5 * u])
  ctx.strokeRect(r.x + T, r.y + T, r.w - 2 * T, r.h - 2 * T)
  ctx.setLineDash([])
  // lace scallops hanging inward from the bezel
  ctx.strokeStyle = c.c
  ctx.lineWidth = Math.max(1, 1.5 * u)
  for (let x = r.x + T + 10 * u; x < r.x + r.w - T - 8 * u; x += 14 * u) {
    ctx.beginPath()
    ctx.arc(x, r.y + T, 6 * u, 0, Math.PI)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, r.y + r.h - T, 6 * u, Math.PI, Math.PI * 2)
    ctx.stroke()
  }
  for (let y = r.y + T + 10 * u; y < r.y + r.h - T - 8 * u; y += 14 * u) {
    ctx.beginPath()
    ctx.arc(r.x + T, y, 6 * u, -Math.PI / 2, Math.PI / 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(r.x + r.w - T, y, 6 * u, Math.PI / 2, Math.PI * 1.5)
    ctx.stroke()
  }
  // hearts, bow, stars
  ctx.fillStyle = c.a
  heartPath(ctx, r.x + 40 * u, r.y + 44 * u, 9 * u)
  ctx.fill()
  ctx.fillStyle = c.b
  heartPath(ctx, r.x + 78 * u, r.y + 32 * u, 5 * u)
  ctx.fill()
  bow(ctx, r.x + r.w - 48 * u, r.y + 42 * u, 14 * u, c.b, c.a)
  ctx.strokeStyle = c.a
  ctx.lineWidth = Math.max(1, 2 * u)
  starPath(ctx, r.x + r.w * 0.35, r.y + 14 * u, 7 * u)
  ctx.stroke()
  ctx.fillStyle = c.b
  starPath(ctx, r.x + r.w * 0.62, r.y + 13 * u, 5 * u)
  ctx.fill()
  // small wings in the left band
  ctx.strokeStyle = c.b
  ctx.lineWidth = Math.max(1, 2 * u)
  const wx = r.x + 52 * u
  const wy = r.y + r.h * 0.5
  for (const d of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(wx, wy)
    ctx.quadraticCurveTo(wx + d * 30 * u, wy - 26 * u, wx + d * 34 * u, wy - 4 * u)
    ctx.moveTo(wx, wy)
    ctx.quadraticCurveTo(wx + d * 26 * u, wy + 2 * u, wx + d * 28 * u, wy + 14 * u)
    ctx.stroke()
  }
  // ♡ in the right band
  ctx.fillStyle = c.a
  ctx.font = `${Math.max(8, 30 * u)}px ${o.fontHand}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('♡', r.x + r.w - 50 * u, r.y + r.h * 0.5)
  // kaomoji and a few doodles along the bottom
  ctx.fillStyle = c.ink
  ctx.font = `${Math.max(8, 24 * u)}px ${o.fontHand}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('(>ᴗ<)', r.x + 30 * u, r.y + r.h - 14 * u)
  ctx.fillStyle = c.a
  heartPath(ctx, r.x + r.w * 0.5, r.y + r.h - 30 * u, 6 * u)
  ctx.fill()
  ctx.strokeStyle = c.b
  starPath(ctx, r.x + r.w * 0.72, r.y + r.h - 32 * u, 7 * u)
  ctx.stroke()
  ctx.restore()
}

/** Ribbon Scrapbook: pale paper, lace edge, ribbon bow, tape, pressed blossoms, a butterfly, a torn corner. */
const ribbon: FramePainter = (ctx, r, c) => {
  const u = unit(r)
  const T = 26 * u
  ctx.save()
  ring(ctx, r, T, c.bg)
  ctx.strokeStyle = c.ink
  ctx.globalAlpha = 0.5
  ctx.lineWidth = Math.max(1, 1.5 * u)
  ctx.strokeRect(r.x + 3 * u, r.y + 3 * u, r.w - 6 * u, r.h - 6 * u)
  ctx.globalAlpha = 1
  // lace: half-circles of paper cut into the photo edge
  ctx.fillStyle = c.bg
  ctx.strokeStyle = c.a
  ctx.lineWidth = Math.max(1, u)
  const step = 15 * u
  const rad = 8 * u
  for (let x = r.x + T + 8 * u; x < r.x + r.w - T - 6 * u; x += step) {
    ctx.beginPath()
    ctx.arc(x, r.y + T, rad, 0, Math.PI)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, r.y + r.h - T, rad, Math.PI, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
  for (let y = r.y + T + 8 * u; y < r.y + r.h - T - 6 * u; y += step) {
    ctx.beginPath()
    ctx.arc(r.x + T, y, rad, -Math.PI / 2, Math.PI / 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(r.x + r.w - T, y, rad, Math.PI / 2, Math.PI * 1.5)
    ctx.fill()
    ctx.stroke()
  }
  // ribbon bow with tails, top-left
  ctx.fillStyle = c.a
  ctx.strokeStyle = c.ink
  ctx.lineWidth = Math.max(1, u)
  ctx.beginPath()
  ctx.moveTo(r.x + 46 * u, r.y + 52 * u)
  ctx.lineTo(r.x + 38 * u, r.y + 88 * u)
  ctx.lineTo(r.x + 46 * u, r.y + 82 * u)
  ctx.lineTo(r.x + 52 * u, r.y + 92 * u)
  ctx.lineTo(r.x + 56 * u, r.y + 52 * u)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  bow(ctx, r.x + 52 * u, r.y + 40 * u, 20 * u, c.a, c.ink)
  // tape pieces
  tape(ctx, r.x + r.w - 62 * u, r.y + 16 * u, 58 * u, 16 * u, 0.5, c.b)
  tape(ctx, r.x + r.w * 0.42, r.y + 10 * u, 46 * u, 14 * u, -0.12, c.b)
  // pressed blossoms in the right band
  blossom(ctx, r.x + r.w - 52 * u, r.y + r.h * 0.38, 15 * u, c.a, c.b)
  blossom(ctx, r.x + r.w - 44 * u, r.y + r.h * 0.6, 11 * u, c.b, c.a)
  // one translucent butterfly, bottom-right
  butterfly(ctx, r.x + r.w - 70 * u, r.y + r.h - 32 * u, 14 * u, c.c, c.ink, 0.65)
  // torn-paper corner, bottom-left
  ctx.fillStyle = c.a
  ctx.strokeStyle = c.ink
  ctx.lineWidth = Math.max(1, u)
  ctx.beginPath()
  ctx.moveTo(r.x, r.y + r.h)
  ctx.lineTo(r.x, r.y + r.h - 62 * u)
  for (let i = 1; i <= 8; i++) {
    const t = i / 8
    const jitter = (i % 2 === 0 ? 4 : -3) * u
    ctx.lineTo(r.x + 62 * u * t + jitter, r.y + r.h - 62 * u * (1 - t) + jitter)
  }
  ctx.lineTo(r.x + 62 * u, r.y + r.h)
  ctx.closePath()
  ctx.fill()
  ctx.globalAlpha = 0.6
  ctx.stroke()
  ctx.restore()
}

/** Digital Diary: early-2000s camera screen with silver and ice bezel, pixel icons, REC, battery, date, note. */
const diary: FramePainter = (ctx, r, c, o) => {
  const u = unit(r)
  const T = 18 * u
  const bar = 26 * u
  ctx.save()
  ring(ctx, r, T, c.bg)
  // scanlines on the side bezels
  ctx.fillStyle = c.ink
  ctx.globalAlpha = 0.12
  for (let y = r.y; y < r.y + r.h; y += 4 * u) {
    ctx.fillRect(r.x, y, T, Math.max(1, u))
    ctx.fillRect(r.x + r.w - T, y, T, Math.max(1, u))
  }
  ctx.globalAlpha = 1
  ctx.strokeStyle = c.b
  ctx.lineWidth = Math.max(1, 2 * u)
  ctx.strokeRect(r.x + T, r.y + T, r.w - 2 * T, r.h - 2 * T)
  ctx.strokeStyle = c.a
  ctx.lineWidth = Math.max(1, 1.5 * u)
  ctx.strokeRect(r.x + T + 3 * u, r.y + T + 3 * u, r.w - 2 * T - 6 * u, r.h - 2 * T - 6 * u)
  // status bars
  ctx.globalAlpha = 0.78
  ctx.fillStyle = c.ink
  ctx.fillRect(r.x, r.y, r.w, bar)
  ctx.fillRect(r.x, r.y + r.h - bar, r.w, bar)
  ctx.globalAlpha = 1
  // REC mark
  ctx.fillStyle = c.c
  ctx.beginPath()
  ctx.arc(r.x + 22 * u, r.y + 13 * u, 4 * u, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = c.b
  ctx.font = `${Math.max(7, 12 * u)}px ${o.fontPixel}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('REC', r.x + 32 * u, r.y + 17 * u)
  // pixel icons: plus, ring, diamond (3 x 3 grids of 3u squares)
  const icons = [
    ['.x.', 'xxx', '.x.'],
    ['xxx', 'x.x', 'xxx'],
    ['.x.', 'x.x', '.x.'],
  ]
  icons.forEach((rows, k) => {
    rows.forEach((row, j) => {
      ;[...row].forEach((ch, i) => {
        if (ch === 'x') px(ctx, r.x + (84 + k * 20) * u + i * 3 * u, r.y + 8 * u + j * 3 * u, 3 * u, c.b)
      })
    })
  })
  // battery
  const bx = r.x + r.w - 60 * u
  ctx.strokeStyle = c.b
  ctx.lineWidth = Math.max(1, 1.5 * u)
  ctx.strokeRect(bx, r.y + 7 * u, 28 * u, 12 * u)
  ctx.fillStyle = c.b
  ctx.fillRect(bx + 28 * u, r.y + 10 * u, 3 * u, 6 * u)
  for (let i = 0; i < 3; i++) ctx.fillRect(bx + 3 * u + i * 8 * u, r.y + 9 * u, 6 * u, 8 * u)
  // focus brackets at the corners of the ring
  ctx.strokeStyle = c.b
  ctx.lineWidth = Math.max(1, 2 * u)
  const L = 14 * u
  const off = 36 * u
  for (const [cx, cy, dx, dy] of [
    [r.x + off, r.y + off + L, 1, -1],
    [r.x + r.w - off, r.y + off + L, -1, -1],
    [r.x + off, r.y + r.h - off - L, 1, 1],
    [r.x + r.w - off, r.y + r.h - off - L, -1, 1],
  ] as const) {
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx, cy + dy * L)
    ctx.lineTo(cx + dx * L, cy + dy * L)
    ctx.stroke()
  }
  // handwritten note and pixel date stamp
  ctx.fillStyle = c.b
  ctx.font = `${Math.max(7, 15 * u)}px ${o.fontHand}`
  ctx.textAlign = 'left'
  ctx.fillText('dear diary ♡', r.x + 14 * u, r.y + r.h - 8 * u)
  if (o.date) {
    ctx.font = `${Math.max(7, 14 * u)}px ${o.fontPixel}`
    ctx.textAlign = 'right'
    ctx.fillText(o.date, r.x + r.w - 14 * u, r.y + r.h - 8 * u)
  }
  ctx.restore()
}

/** Sweet Nightmare: pink and plum checker, bats, web corner, sheet ghost, pink pumpkin, bows. */
const nightmare: FramePainter = (ctx, r, c) => {
  const u = unit(r)
  const sq = 14 * u
  ctx.save()
  const cols = Math.ceil(r.w / sq)
  const rows = Math.ceil((r.h - 4 * sq) / sq)
  const cell = (x: number, y: number, w: number, h: number, odd: boolean) => {
    ctx.fillStyle = odd ? c.ink : c.bg
    ctx.fillRect(x, y, w, h)
  }
  for (let col = 0; col < cols; col++) {
    const x = r.x + col * sq
    const w = Math.min(sq, r.x + r.w - x)
    for (let k = 0; k < 2; k++) {
      cell(x, r.y + k * sq, w, sq, (col + k) % 2 === 1)
      cell(x, r.y + r.h - (2 - k) * sq, w, sq, (col + k + 1) % 2 === 1)
    }
  }
  for (let row = 0; row < rows; row++) {
    const y = r.y + 2 * sq + row * sq
    const h = Math.min(sq, r.y + r.h - 2 * sq - y)
    if (h <= 0) continue
    for (let k = 0; k < 2; k++) {
      cell(r.x + k * sq, y, sq, h, (row + k) % 2 === 1)
      cell(r.x + r.w - (2 - k) * sq, y, sq, h, (row + k + 1) % 2 === 1)
    }
  }
  ctx.strokeStyle = c.b
  ctx.lineWidth = Math.max(1, 2 * u)
  ctx.strokeRect(r.x + 2 * sq, r.y + 2 * sq, r.w - 4 * sq, r.h - 4 * sq)
  // spider-web corner, top-right
  web(ctx, r.x + r.w, r.y, -1, 1, 62 * u, c.ink)
  // bats along the top
  bat(ctx, r.x + r.w * 0.3, r.y + 48 * u, 9 * u, c.ink)
  bat(ctx, r.x + r.w * 0.58, r.y + 52 * u, 7 * u, c.ink)
  // bow, top-left
  bow(ctx, r.x + 50 * u, r.y + 50 * u, 14 * u, c.a, c.ink)
  // stickers along the bottom: sheet ghost, pink pumpkin
  sheetGhost(ctx, r.x + 54 * u, r.y + r.h - 46 * u, 18 * u, c.b, c.ink)
  pinkPumpkin(ctx, r.x + r.w - 56 * u, r.y + r.h - 44 * u, 16 * u, c.a, c.ink)
  ctx.fillStyle = c.b
  starPath(ctx, r.x + r.w * 0.5, r.y + r.h - 50 * u, 6 * u)
  ctx.fill()
  ctx.restore()
}

/** Christmas Keepsake: cream lace, vintage red ribbon, champagne stars and tiny ornaments. */
const christmas: FramePainter = (ctx, r, c) => {
  const u = unit(r)
  const T = 27 * u
  ctx.save()
  ring(ctx, r, T, c.bg)
  ctx.strokeStyle = c.a
  ctx.lineWidth = Math.max(1, 2 * u)
  ctx.strokeRect(r.x + T, r.y + T, r.w - 2 * T, r.h - 2 * T)
  ctx.strokeStyle = c.c
  ctx.lineWidth = Math.max(1, u)
  for (let x = r.x + T + 8 * u; x < r.x + r.w - T; x += 16 * u) {
    for (const y of [r.y + T, r.y + r.h - T]) {
      ctx.beginPath()
      ctx.arc(x, y, 6 * u, y === r.y + T ? 0 : Math.PI, y === r.y + T ? Math.PI : Math.PI * 2)
      ctx.stroke()
    }
  }
  bow(ctx, r.x + 48 * u, r.y + 45 * u, 18 * u, c.a, c.ink)
  bow(ctx, r.x + r.w - 48 * u, r.y + r.h - 43 * u, 13 * u, c.a, c.ink)
  ctx.fillStyle = c.b
  for (const [x, y, size] of [[0.36, 13, 6], [0.57, 14, 5], [0.76, 15, 7]] as const) {
    starPath(ctx, r.x + r.w * x, r.y + y * u, size * u)
    ctx.fill()
  }
  ctx.strokeStyle = c.ink
  ctx.fillStyle = c.c
  ctx.lineWidth = Math.max(1, u)
  for (const x of [r.x + 49 * u, r.x + r.w - 48 * u]) {
    const y = x < r.x + r.w / 2 ? r.y + r.h - 48 * u : r.y + 49 * u
    ctx.beginPath()
    ctx.arc(x, y, 12 * u, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x, y - 12 * u)
    ctx.lineTo(x, y - 24 * u)
    ctx.stroke()
  }
  ctx.restore()
}

/** Moonlit Halloween: plum lace, crescent moons, bats, stars and a friendly ghost. */
const halloween: FramePainter = (ctx, r, c) => {
  const u = unit(r)
  const T = 25 * u
  ctx.save()
  ring(ctx, r, T, c.bg)
  ctx.strokeStyle = c.a
  ctx.lineWidth = Math.max(1, 2 * u)
  ctx.setLineDash([5 * u, 5 * u])
  ctx.strokeRect(r.x + T, r.y + T, r.w - 2 * T, r.h - 2 * T)
  ctx.setLineDash([])
  web(ctx, r.x + r.w, r.y, -1, 1, 56 * u, c.c)
  bat(ctx, r.x + r.w * 0.38, r.y + 18 * u, 8 * u, c.ink)
  bat(ctx, r.x + r.w * 0.62, r.y + 17 * u, 6 * u, c.ink)
  sheetGhost(ctx, r.x + 49 * u, r.y + r.h - 45 * u, 17 * u, c.c, c.ink)
  pinkPumpkin(ctx, r.x + r.w - 48 * u, r.y + r.h - 42 * u, 14 * u, c.a, c.ink)
  ctx.fillStyle = c.b
  ctx.beginPath()
  ctx.arc(r.x + 48 * u, r.y + 48 * u, 16 * u, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = c.bg
  ctx.beginPath()
  ctx.arc(r.x + 56 * u, r.y + 42 * u, 15 * u, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = c.c
  for (const [x, y, size] of [[0.24, 0.94, 5], [0.52, 0.95, 7], [0.77, 0.93, 4]] as const) {
    starPath(ctx, r.x + r.w * x, r.y + r.h * y, size * u)
    ctx.fill()
  }
  ctx.restore()
}

export const FRAME_PAINTERS: Record<FrameId, FramePainter> = { doodle, ribbon, diary, nightmare, christmas, halloween }

/** Texture for the whole strip background, in the frame's palette. Deterministic. */
export function paintFrameTexture(ctx: Ctx, id: FrameId, w: number, h: number, c: FrameColors) {
  ctx.save()
  if (id === 'doodle') {
    ctx.globalAlpha = 0.25
    ctx.fillStyle = c.c
    for (let y = 18, row = 0; y < h; y += 36, row++) {
      for (let x = row % 2 ? 36 : 18; x < w; x += 36) {
        ctx.beginPath()
        ctx.arc(x, y, 2.4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (id === 'ribbon') {
    ctx.globalAlpha = 0.45
    ctx.strokeStyle = c.a
    ctx.lineWidth = 1
    for (let y = 28; y < h; y += 56) {
      for (let x = 28; x < w; x += 56) {
        ctx.beginPath()
        ctx.arc(x, y, 11, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(x, y, 5, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  } else if (id === 'diary') {
    ctx.globalAlpha = 0.09
    ctx.fillStyle = c.ink
    for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1.5)
  } else if (id === 'nightmare') {
    ctx.globalAlpha = 0.28
    ctx.fillStyle = c.a
    for (let row = 0; row * 40 < h; row++) {
      for (let col = 0; col * 40 < w; col++) {
        if ((row + col) % 2 === 0) ctx.fillRect(col * 40, row * 40, 40, 40)
      }
    }
  } else if (id === 'christmas') {
    ctx.globalAlpha = 0.22
    ctx.strokeStyle = c.b
    for (let y = 24; y < h; y += 54) {
      for (let x = 24; x < w; x += 54) {
        starPath(ctx, x, y, 5)
        ctx.stroke()
      }
    }
  } else {
    ctx.globalAlpha = 0.2
    ctx.fillStyle = c.c
    for (let y = 18; y < h; y += 44) {
      for (let x = (Math.floor(y / 44) % 2 ? 36 : 18); x < w; x += 44) {
        ctx.beginPath()
        ctx.arc(x, y, 2.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  ctx.restore()
}
