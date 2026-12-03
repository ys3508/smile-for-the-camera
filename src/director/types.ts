// Director types. Types only: no runtime imports from ui, audio or booth.

export type Phase =
  | 'IDLE'
  | 'CONSENT'
  | 'SWEET'
  | 'UNEASE'
  | 'BREACH'
  | 'TAKEN'
  | 'DEVELOP'
  | 'RECEIPT'
export type Intensity = 'gentle' | 'full'
export type Mode = 'sweet' | 'other'

export type Input =
  | { type: 'enter' }
  | { type: 'start' }
  | { type: 'exit' }
  | { type: 'setIntensity'; intensity: Intensity }
  | { type: 'shot'; index: number } // from Booth.onShot
  | { type: 'flash' } // from Booth.onFlash
  | { type: 'tick'; dtMs: number } // dtMs >= 0
  | { type: 'signal'; name: 'smile' | 'blink' | 'facePresent'; value: boolean }

// Mirrors src/audio/sounds.ts (re-declared so this file has no runtime import).
export type SoundName =
  | 'jingle'
  | 'jingle-flat'
  | 'jingle-detuned'
  | 'room-tone'
  | 'drone'
  | 'tick'
  | 'knock'
  | 'shutter'
  | 'printer-hum'
  | 'dim-hum'
  | 'silence'
  | 'stop'

export type ShadeRef = { shade: 1 | 2 | 3 } | { clean: true }

export type UiOp =
  | { op: 'consent'; intensity: Intensity; lines: readonly string[] }
  | { op: 'prompt'; text: string; fiction?: boolean }
  | { op: 'chip'; text: string | null }
  | { op: 'kaomoji'; text: string }
  | { op: 'countdown'; values: readonly number[]; stepMs: number; holdLastMs: number }
  | { op: 'progress'; value: number } // 0..1
  | { op: 'blob'; step: number; of: number } // 0 = tray window border, of = on the preview
  | { op: 'eyes'; target: 'blob' | 'front' }
  | { op: 'fade'; level: 0 | 0.5; ms: number; holdUntil: 'shot' } // luminance effect
  | { op: 'receipt-buttons' }
  | { op: 'navigate'; to: 'sweet' }

export type FrameSpec = { shade: 1 | 2 | 3 | null; pose?: 'own' }

export type CompositorOp =
  | { op: 'setMirrorDelay'; ms: number }
  | { op: 'freezeMirror' }
  | { op: 'unfreezeMirror' }
  | { op: 'develop'; frames: readonly [FrameSpec, FrameSpec, FrameSpec, FrameSpec] }
  | { op: 'receipt'; lines: readonly string[] }

export type BoothOp =
  | { op: 'capture'; shot: 4; silent: true }
  | { op: 'setThumbnail'; index: 0 | 1 | 2; image: ShadeRef }
  | { op: 'setPrint'; index: 0 | 1 | 2; image: ShadeRef }

// `source` is an event id or 'core'. `delayMs` is relative to the step that produced the effect.
export type Effect = { delayMs: number; source: string; sudden?: true } & (
  | ({ kind: 'ui' } & UiOp)
  | { kind: 'decay'; value: number }
  | { kind: 'audio'; sound: SoundName; volume: number; durationMs?: number }
  | ({ kind: 'booth' } & BoothOp)
  | ({ kind: 'compositor' } & CompositorOp)
  | { kind: 'stop-camera'; reason: 'shot-4' | 'exit' }
)

export interface Beat {
  id:
    | '0:00'
    | '0:08'
    | '0:14'
    | '0:22'
    | '0:30'
    | '0:38'
    | '0:44'
    | '0:54'
    | '1:06'
    | '1:13'
    | '1:19'
    | '1:31'
  atMs: number
  phase: Phase
  decay: number
  advance: 'user' | 'timer' | 'shot' | 'smile' | 'blink' | 'auto' // the "Advance when" column
  entryShots: number // shots recorded before the beat can be entered
  needsBlobArrival?: true
  events: readonly string[] // event ids run on entry
}

export interface DirectorState {
  phase: Phase
  mode: Mode // 'sweet' only when phase is IDLE
  intensity: Intensity // default 'gentle'
  clockMs: number // sum of tick dtMs, plus forward jumps on early entry
  beat: number // index into BEATS, -1 in IDLE
  shots: number // 0..4, from `shot` inputs
  decay: number // highest decay emitted this session
  lastLuminanceMs: number | null
  suddenRuns: 0 | 1
  blob: { step: number; nextAtMs: number | null }
  captureScheduled: boolean
}

export interface EventContext {
  readonly intensity: Intensity
  readonly beat: Beat['id']
  readonly trigger: 'enter' | 'step'
  readonly state: Readonly<DirectorState>
}

export interface HorrorEvent {
  readonly id: string
  readonly phase: Phase | readonly Phase[]
  readonly intensity: 'both' | 'gentle' | 'full'
  readonly sudden: boolean
  readonly describe: string // one line, no line break
  readonly run: (ctx: EventContext) => Effect[] // pure, plain data
}
