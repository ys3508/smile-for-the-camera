import { MAX_CAPTURE_EDGE } from './timing.ts'

export function fitSize(w: number, h: number, maxEdge = MAX_CAPTURE_EDGE): { w: number; h: number } {
  const longEdge = Math.max(w, h)
  if (longEdge <= maxEdge) return { w, h }
  const k = maxEdge / longEdge
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

export interface CaptureDeps {
  createCanvas?: (w: number, h: number) => HTMLCanvasElement
  createBitmap?: (src: HTMLCanvasElement) => Promise<ImageBitmap>
}

/** Draw the current video frame mirrored, so the photo matches the preview. */
export async function grabFrame(video: HTMLVideoElement, deps: CaptureDeps = {}): Promise<ImageBitmap> {
  const vw = video.videoWidth
  const vh = video.videoHeight
  if (!vw || !vh) throw new Error('Video has no frame yet')
  const { w, h } = fitSize(vw, vh)
  const canvas =
    deps.createCanvas?.(w, h) ??
    Object.assign(document.createElement('canvas'), { width: w, height: h })
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  ctx.save()
  ctx.translate(w, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(video, 0, 0, w, h)
  ctx.restore()
  const bitmap = await (deps.createBitmap ?? ((c) => createImageBitmap(c)))(canvas)
  // Release the scratch canvas memory (matters on mobile Safari).
  canvas.width = 0
  canvas.height = 0
  return bitmap
}
