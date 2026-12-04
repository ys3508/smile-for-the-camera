import { useEffect, useRef } from 'react'
import { applyLook } from '../booth/index.ts'
import type { Booth, Look } from '../booth/index.ts'
import { PREVIEW_H, PREVIEW_W } from './FrameOverlay.tsx'

/**
 * The live image. The camera `<video>` stays mounted but invisible. Every frame is drawn mirrored and
 * cover-cropped into a canvas, then rendered through the same look pipeline as tray and strip output.
 */
export function PreviewStage({ booth, filter, amount = 1 }: { booth: Booth; filter: Look; amount?: number }) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const filterSource = useRef<HTMLCanvasElement>(null)
  const filterRef = useRef(filter)
  const amountRef = useRef(amount)

  useEffect(() => {
    filterRef.current = filter
  }, [filter])

  useEffect(() => {
    amountRef.current = amount
  }, [amount])

  useEffect(() => {
    const element = host.current
    if (!element) return
    const video = booth.video
    element.appendChild(video)
    return () => video.remove()
  }, [booth])

  useEffect(() => {
    const output = canvas.current
    const context = output?.getContext('2d', { willReadFrequently: true })
    if (!output || !context || typeof requestAnimationFrame !== 'function') return
    const video = booth.video
    let frame = 0
    let last = 0

    const tick = (time: number) => {
      frame = requestAnimationFrame(tick)
      if (time - last < 40) return
      last = time
      const videoWidth = video.videoWidth
      const videoHeight = video.videoHeight
      if (!videoWidth || !videoHeight || video.readyState < 2) return
      const scale = Math.max(PREVIEW_W / videoWidth, PREVIEW_H / videoHeight)
      const sourceWidth = PREVIEW_W / scale
      const sourceHeight = PREVIEW_H / scale
      context.save()
      context.translate(PREVIEW_W, 0)
      context.scale(-1, 1)
      context.drawImage(
        video,
        (videoWidth - sourceWidth) / 2,
        (videoHeight - sourceHeight) / 2,
        sourceWidth,
        sourceHeight,
        0,
        0,
        PREVIEW_W,
        PREVIEW_H,
      )
      context.restore()

      filterSource.current?.getContext('2d')?.drawImage(output, 0, 0, 64, 48)
      applyLook(output, filterRef.current, amountRef.current)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [booth])

  return (
    <div className="preview">
      <div className="video-source" ref={host} />
      <canvas ref={filterSource} className="filter-source-canvas" width={64} height={48} hidden aria-hidden="true" />
      <canvas ref={canvas} className="preview-canvas" width={PREVIEW_W} height={PREVIEW_H} aria-label="Live camera preview" />
    </div>
  )
}
