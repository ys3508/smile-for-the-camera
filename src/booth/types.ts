export type Img = ImageBitmap | HTMLCanvasElement

export const SHOT_COUNT = 4

export type FrameId = 'pumpkin' | 'bat' | 'ghost'
export const FRAME_IDS: readonly FrameId[] = ['pumpkin', 'bat', 'ghost']

export type CameraErrorKind = 'denied' | 'no-device' | 'failed'

export type Phase =
  | 'idle'
  | 'starting'
  | 'ready'
  | 'counting'
  | 'capturing'
  | 'done'
  | 'ended'
  | 'error'

export interface Shot {
  readonly captured: ImageBitmap
  /** What the tray displays. */
  readonly thumb: Img
  /** What the strip prints. */
  readonly print: Img
}

export interface BoothState {
  readonly phase: Phase
  readonly frame: FrameId
  readonly shots: readonly Shot[]
  readonly countdown: 3 | 2 | 1 | null
  readonly error?: CameraErrorKind
}
