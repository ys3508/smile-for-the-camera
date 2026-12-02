import { useEffect, useRef } from 'react'
import { FRAME_PAINTERS, readPalette } from '../booth/index.ts'
import type { FrameId } from '../booth/index.ts'

import { formatDate } from '../booth/index.ts'

const dateStamp = () => formatDate(new Date())

export const PREVIEW_W = 640
export const PREVIEW_H = 435

/** The selected frame drawn over the live image. Decorations stay in the outer ring (see frames.ts). */
export function FrameOverlay({ frame }: { frame: FrameId }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const p = readPalette()
    ctx.clearRect(0, 0, PREVIEW_W, PREVIEW_H)
    FRAME_PAINTERS[frame](ctx, { x: 0, y: 0, w: PREVIEW_W, h: PREVIEW_H }, p.frames[frame], {
      date: dateStamp(),
      fontPixel: p.fontPixel,
      fontHand: p.fontHand,
    })
  }, [frame])
  return <canvas ref={ref} className="frame-overlay" width={PREVIEW_W} height={PREVIEW_H} aria-hidden="true" />
}
