import type { CameraErrorKind } from './types.ts'

export type GetUserMedia = (c: MediaStreamConstraints) => Promise<MediaStream>

export class CameraError extends Error {
  readonly kind: CameraErrorKind
  constructor(kind: CameraErrorKind, cause?: unknown) {
    super(`camera: ${kind}`, { cause })
    this.name = 'CameraError'
    this.kind = kind
  }
}

export function classifyError(e: unknown): CameraErrorKind {
  const name = (e as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') {
    return 'no-device'
  }
  return 'failed'
}

export interface CameraHandle {
  readonly stream: MediaStream
  /** Stops every track. Safe to call more than once. */
  stop(): void
  /** Called once if a track ends without stop() (for example, the device is unplugged). */
  onEnded(cb: () => void): void
}

export const VIDEO_CONSTRAINTS: MediaStreamConstraints = {
  video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
  audio: false,
}

function defaultGetUserMedia(c: MediaStreamConstraints): Promise<MediaStream> {
  const md = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices
  if (!md?.getUserMedia) return Promise.reject(new CameraError('failed'))
  return md.getUserMedia(c)
}

export async function openCamera(getUserMedia: GetUserMedia = defaultGetUserMedia): Promise<CameraHandle> {
  let stream: MediaStream
  try {
    stream = await getUserMedia(VIDEO_CONSTRAINTS)
  } catch (e) {
    throw e instanceof CameraError ? e : new CameraError(classifyError(e), e)
  }
  let stopped = false
  let endedCb: (() => void) | undefined
  const tracks = stream.getTracks()
  const handleEnded = () => {
    if (stopped) return
    endedCb?.()
  }
  for (const t of tracks) t.addEventListener('ended', handleEnded)
  return {
    stream,
    stop() {
      if (stopped) return
      stopped = true
      for (const t of stream.getTracks()) {
        t.removeEventListener('ended', handleEnded)
        t.stop()
      }
      for (const t of tracks) {
        t.removeEventListener('ended', handleEnded)
        t.stop()
      }
    },
    onEnded(cb) {
      endedCb = cb
    },
  }
}
