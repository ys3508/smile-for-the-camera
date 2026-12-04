import type { Look } from './looks.ts'

export type Img = ImageBitmap | HTMLCanvasElement

export const SHOT_COUNT = 4

export type FrameId = 'doodle' | 'ribbon' | 'diary' | 'nightmare' | 'christmas' | 'halloween'
export const FRAME_IDS: readonly FrameId[] = ['doodle', 'ribbon', 'diary', 'nightmare', 'christmas', 'halloween']

export type CameraErrorKind = 'denied' | 'no-device' | 'failed'

export type Phase =
  | 'idle'
  | 'starting'
  | 'ready'
  | 'counting'
  | 'capturing'
  | 'reviewing'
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
  readonly filter: Look
  readonly filterAmount: number
  readonly shots: readonly Shot[]
  readonly countdown: 3 | 2 | 1 | null
  /** The shot being replaced, while a retake is in progress. */
  readonly retakeIndex: number | null
  readonly error?: CameraErrorKind
}
