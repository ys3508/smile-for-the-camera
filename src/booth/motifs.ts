/**
 * Generic drawing primitives for frames and strip stickers. Original shapes only, no existing characters or brands.
 * All coordinates are computed directly (no translate/rotate), so painters can be checked geometrically.
 * Each helper documents its extent from (x, y) in units of the size argument.
 */
type Ctx = CanvasRenderingContext2D

/** Heart. Extent: x +-1.4s, y -1.0s to +0.9s. */
export function heartPath(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(x, y + s * 0.9)
  ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.0, x, y - s * 0.3)
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.0, x + s * 1.4, y - s * 0.1, x, y + s * 0.9)
  ctx.closePath()
}

/** Five-point star. Extent: +-R. */
export function starPath(ctx: Ctx, x: number, y: number, R: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? R : R * 0.45
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const px = x + Math.cos(a) * rad
    const py = y + Math.sin(a) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

/** Bow. Extent: x +-1.2s, y +-0.9s. */
export function bow(ctx: Ctx, x: number, y: number, s: number, fill: string, ink: string) {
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

/** Bat silhouette. Extent: x +-1.3s, y -0.9s to +0.4s. */
export function bat(ctx: Ctx, x: number, y: number, s: number, fill: string) {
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

/** Cute sheet ghost with dot eyes. Sticker only. Extent: x +-0.7s, y -0.7s to +1.0s. */
export function sheetGhost(ctx: Ctx, x: number, y: number, s: number, body: string, ink: string) {
  ctx.fillStyle = body
  ctx.strokeStyle = ink
  ctx.lineWidth = Math.max(1, s / 10)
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
  ctx.fillStyle = ink
  for (const d of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(x + d * s * 0.25, y - s * 0.05, Math.max(1, s * 0.09), 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Pink pumpkin. Sticker only. Extent: x +-1.0s, y -1.1s to +0.75s. */
export function pinkPumpkin(ctx: Ctx, x: number, y: number, s: number, fill: string, ink: string) {
  ctx.fillStyle = fill
  ctx.strokeStyle = ink
  ctx.lineWidth = Math.max(1, s / 10)
  for (const [dx, rx] of [
    [-0.45, 0.55],
    [0.45, 0.55],
    [0, 0.5],
  ] as const) {
    ctx.beginPath()
    ctx.ellipse(x + dx * s, y, rx * s, s * 0.7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(x, y - s * 0.7)
  ctx.quadraticCurveTo(x + s * 0.05, y - s * 0.95, x + s * 0.3, y - s * 1.1)
  ctx.stroke()
}

/** Five-petal blossom. Extent: +-r. */
export function blossom(ctx: Ctx, x: number, y: number, r: number, petal: string, core: string) {
  ctx.fillStyle = petal
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5 - Math.PI / 2
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(x, y, r * 0.22, 0, Math.PI * 2)
  ctx.fill()
}

/** Butterfly. Extent: x +-1.1s, y +-0.9s. */
export function butterfly(ctx: Ctx, x: number, y: number, s: number, fill: string, ink: string, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = fill
  for (const d of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + d * s * 0.5, y - s * 1.0, x + d * s * 1.2, y - s * 0.8, x + d * s * 1.0, y - s * 0.1)
    ctx.bezierCurveTo(x + d * s * 0.9, y + s * 0.2, x + d * s * 0.3, y + s * 0.1, x, y)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + d * s * 0.9, y + s * 0.1, x + d * s * 0.9, y + s * 0.8, x + d * s * 0.4, y + s * 0.8)
    ctx.bezierCurveTo(x + d * s * 0.1, y + s * 0.7, x, y + s * 0.3, x, y)
    ctx.fill()
  }
  ctx.strokeStyle = ink
  ctx.lineWidth = Math.max(1, s / 12)
  ctx.beginPath()
  ctx.moveTo(x, y - s * 0.4)
  ctx.lineTo(x, y + s * 0.5)
  ctx.stroke()
  ctx.restore()
}

/** Tape piece as a rotated rectangle, from computed corners. Extent: half-diagonal of (w, h). */
export function tape(ctx: Ctx, x: number, y: number, w: number, h: number, rot: number, fill: string, alpha = 0.85) {
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const pts = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([px, py]) => [x + px * c - py * s, y + px * s + py * c])
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = fill
  ctx.beginPath()
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Spider web in a corner. (cx, cy) is the corner; dx and dy are -1 or 1 toward the photo. Extent: R. */
export function web(ctx: Ctx, cx: number, cy: number, dx: number, dy: number, R: number, ink: string) {
  ctx.strokeStyle = ink
  ctx.lineWidth = Math.max(1, R / 50)
  const rays = 5
  for (let i = 0; i <= rays; i++) {
    const a = (i / rays) * (Math.PI / 2)
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + dx * Math.cos(a) * R, cy + dy * Math.sin(a) * R)
    ctx.stroke()
  }
  for (const k of [0.3, 0.55, 0.8, 1]) {
    ctx.beginPath()
    for (let i = 0; i <= rays; i++) {
      const a = (i / rays) * (Math.PI / 2)
      const px = cx + dx * Math.cos(a) * R * k
      const py = cy + dy * Math.sin(a) * R * k
      if (i === 0) ctx.moveTo(px, py)
      else ctx.quadraticCurveTo(
        cx + dx * Math.cos(a - Math.PI / 20) * R * k * 0.93,
        cy + dy * Math.sin(a - Math.PI / 20) * R * k * 0.93,
        px,
        py,
      )
    }
    ctx.stroke()
  }
}

/** Small pixel square, for icons and diary UI. */
export function px(ctx: Ctx, x: number, y: number, s: number, fill: string) {
  ctx.fillStyle = fill
  ctx.fillRect(x, y, s, s)
}

/** Pixel heart on a 7x6 grid of squares of size s. Extent: 7s by 6s from (x, y). */
export function pixelHeart(ctx: Ctx, x: number, y: number, s: number, fill: string) {
  const rows = ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...']
  rows.forEach((row, j) => {
    ;[...row].forEach((ch, i) => {
      if (ch === 'x') px(ctx, x + i * s, y + j * s, s, fill)
    })
  })
}
