import { useEffect, useRef } from 'react'
import { filterCanvas, parseColor, readPalette } from '../booth/index.ts'
import type { Booth, FilterId } from '../booth/index.ts'
import { PREVIEW_H, PREVIEW_W } from './FrameOverlay.tsx'

/**
 * The live image. The camera `<video>` stays mounted but invisible. Every frame is drawn mirrored and
 * cover-cropped into a canvas, then run through the same pixel filter the captured photos get.
 * Nothing else (no CSS tint, grain or overlay) touches the image.
 */
export function PreviewStage({ booth, filter }: { booth: Booth; filter: FilterId }) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const filterRef = useRef(filter)

  useEffect(() => {
    filterRef.current = filter
  }, [filter])

  useEffect(() => {
    const el = host.current
    if (!el) return
    const video = booth.video
    el.appendChild(video)
    return () => {
      video.remove()
    }
  }, [booth])

  useEffect(() => {
    const c = canvas.current
    const ctx = c?.getContext('2d', { willReadFrequently: true })
    if (!c || !ctx || typeof requestAnimationFrame !== 'function') return
    const video = booth.video
    const tint = parseColor(readPalette().photoTint)
    let raf = 0
    let last = 0
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick)
      if (t - last < 40) return // about 24 fps keeps the pixel filter cheap
      last = t
      const vw = video.videoWidth
      const vh = video.videoHeight
      if (!vw || !vh || video.readyState < 2) return
      const k = Math.max(PREVIEW_W / vw, PREVIEW_H / vh)
      const sw = PREVIEW_W / k
      const sh = PREVIEW_H / k
      ctx.save()
      ctx.translate(PREVIEW_W, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, PREVIEW_W, PREVIEW_H)
      ctx.restore()
      filterCanvas(c, filterRef.current, tint)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [booth])

  return (
    <div className="preview">
      <div className="video-source" ref={host} />
      <canvas ref={canvas} className="preview-canvas" width={PREVIEW_W} height={PREVIEW_H} aria-label="Live camera preview" />
    </div>
  )
}
