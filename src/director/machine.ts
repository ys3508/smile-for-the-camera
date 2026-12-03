// Director core reducer. Pure: no timers, DOM, audio or runtime imports from ui, audio or booth.
import { byId } from './registry'
import {
  BEATS,
  BLOB_STEPS,
  BLOB_STEP_MS,
  CONSENT_LINES,
  FADE_MS,
  GENTLE_VOLUME_CAP,
  MIN_LUMINANCE_GAP_MS,
  SHUTTER_VOLUME,
} from './timeline'
import type { Beat, DirectorState, Effect, HorrorEvent, Input, Intensity, Phase } from './types'

export const initialState: DirectorState = {
  phase: 'IDLE',
  mode: 'sweet',
  intensity: 'gentle',
  clockMs: 0,
  beat: -1,
  shots: 0,
  decay: 0,
  lastLuminanceMs: null,
  suddenRuns: 0,
  blob: { step: 0, nextAtMs: null },
  captureScheduled: false,
}

export const RECEIPT_LINES: readonly string[] = [
  'Booth No. 4',
  'PARTICIPANTS: 2',
  'PHOTOS TAKEN: 5',
  'see you again',
]

interface Out {
  state: DirectorState
  effects: Effect[]
}

const START_BEAT_INDEX = 1 // the 0:08 beat

// ---- effect helpers (plain data) -------------------------------------------------

const decayFx = (value: number): Effect => ({ delayMs: 0, source: 'core', kind: 'decay', value })
const audioFx = (sound: Extract<Effect, { kind: 'audio' }>['sound'], volume: number): Effect => ({
  delayMs: 0,
  source: 'core',
  kind: 'audio',
  sound,
  volume,
})
const stopAudioFx = (): Effect => audioFx('stop', 0)

// ---- phases ----------------------------------------------------------------------

const PLAYING: readonly Phase[] = ['SWEET', 'UNEASE', 'BREACH', 'TAKEN', 'DEVELOP', 'RECEIPT']
const isPlaying = (p: Phase): boolean => PLAYING.includes(p)

function phaseMatches(event: HorrorEvent, phase: Phase): boolean {
  return Array.isArray(event.phase)
    ? (event.phase as readonly Phase[]).includes(phase)
    : event.phase === phase
}

function intensityAllowed(event: HorrorEvent, intensity: Intensity): boolean {
  return event.intensity === 'both' || event.intensity === intensity
}

// ---- beat entry ------------------------------------------------------------------

function coreEffects(beat: Beat): Effect[] {
  switch (beat.id) {
    case '0:08':
      return [
        { delayMs: 0, source: 'core', kind: 'ui', op: 'prompt', text: 'Smile for the camera' },
        { delayMs: 0, source: 'core', kind: 'ui', op: 'kaomoji', text: '(>ᴗ<)' },
      ]
    case '0:30':
      return [stopAudioFx(), audioFx('room-tone', 0.15)]
    case '1:19':
      return [
        audioFx('printer-hum', 0.2),
        {
          delayMs: 0,
          source: 'core',
          kind: 'compositor',
          op: 'develop',
          frames: [{ shade: 1 }, { shade: 2 }, { shade: 3, pose: 'own' }, { shade: null }],
        },
      ]
    case '1:31':
      return [
        { delayMs: 0, source: 'core', kind: 'compositor', op: 'receipt', lines: RECEIPT_LINES },
        { delayMs: 0, source: 'core', kind: 'ui', op: 'receipt-buttons' },
        stopAudioFx(),
      ]
    default:
      return []
  }
}

function enterBeat(state: DirectorState, index: number): Out {
  const beat = BEATS[index]!
  let next: DirectorState = {
    ...state,
    beat: index,
    phase: beat.phase,
    mode: 'other',
    clockMs: Math.max(state.clockMs, beat.atMs),
  }
  const effects: Effect[] = [decayFx(beat.decay), ...coreEffects(beat)]
  for (const id of beat.events) {
    const event = byId(id)
    if (!event) continue
    if (!phaseMatches(event, beat.phase) || !intensityAllowed(event, next.intensity)) continue
    if (event.sudden && next.suddenRuns === 1) continue
    const produced = event.run({ intensity: next.intensity, beat: beat.id, trigger: 'enter', state: next })
    effects.push(...produced)
    if (event.sudden && next.intensity === 'full') next = { ...next, suddenRuns: 1 }
    if (event.id === 'the-escape') {
      next = { ...next, blob: { step: 1, nextAtMs: next.clockMs + BLOB_STEP_MS[next.intensity] } }
    }
    if (produced.some((e) => e.kind === 'booth' && e.op === 'capture')) {
      next = { ...next, captureScheduled: true }
    }
  }
  return { state: next, effects }
}

/** Emits one blob step through the-escape and schedules the next, or closes the schedule on arrival. */
function blobStep(state: DirectorState, delayMs: number): Out {
  const event = byId('the-escape')
  if (!event || state.blob.nextAtMs === null || state.blob.step >= BLOB_STEPS) return { state, effects: [] }
  const effects = event
    .run({ intensity: state.intensity, beat: BEATS[state.beat]!.id, trigger: 'step', state })
    .map((e) => ({ ...e, delayMs: e.delayMs + delayMs }))
  const step = state.blob.step + 1
  const nextAtMs = step >= BLOB_STEPS ? null : state.blob.nextAtMs + BLOB_STEP_MS[state.intensity]
  return { state: { ...state, blob: { step, nextAtMs } }, effects }
}
/** Steps the blob for every interval that elapsed since `fromMs`. */
function blobDue(state: DirectorState, fromMs: number): Out {
  let current = state
  const effects: Effect[] = []
  while (current.blob.nextAtMs !== null && current.blob.nextAtMs <= current.clockMs) {
    const out = blobStep(current, Math.max(0, current.blob.nextAtMs - fromMs))
    if (out.state === current) break
    current = out.state
    effects.push(...out.effects)
  }
  return { state: current, effects }
}
function canEnter(state: DirectorState, beat: Beat, smile: boolean): boolean {
  if (state.shots < beat.entryShots) return false
  if (beat.needsBlobArrival && state.blob.step < BLOB_STEPS) return false
  if (state.clockMs >= beat.atMs) return beat.advance !== 'user'
  if (beat.advance === 'shot') return true
  if (beat.advance === 'smile') return smile
  return false
}

/** Enters beats one at a time, in order, while the next beat's entry condition holds. */
function advance(state: DirectorState, smile = false): Out {
  let current = state
  const effects: Effect[] = []
  while (current.beat + 1 < BEATS.length) {
    const beat = BEATS[current.beat + 1]!
    if (!canEnter(current, beat, smile)) break
    const out = enterBeat(current, current.beat + 1)
    current = out.state
    effects.push(...out.effects)
  }
  return { state: current, effects }
}

// ---- finalize --------------------------------------------------------------------

const isLuminance = (e: Effect): boolean =>
  (e.kind === 'ui' && e.op === 'fade') || (e.kind === 'booth' && e.op === 'capture')

/**
 * Applies the safety rules to the effects of one step and returns the updated
 * state (decay floor, last luminance time). `prev` is the state before the step.
 */
export function finalize(prev: DirectorState, next: DirectorState, effects: readonly Effect[]): Out {
  let fx: Effect[] = [...effects]

  if (next.intensity === 'gentle') {
    fx = fx
      .filter((e) => !e.sudden)
      .map((e) => (e.kind === 'audio' ? { ...e, volume: Math.min(e.volume, GENTLE_VOLUME_CAP) } : e))
  }

  let floor = prev.decay
  fx = fx.map((e) => {
    if (e.kind !== 'decay') return e
    const value = Math.max(e.value, floor)
    floor = value
    return value === e.value ? e : { ...e, value }
  })

  fx = fx.map((e) =>
    e.kind === 'ui' && e.op === 'fade' && e.ms < FADE_MS ? { ...e, ms: FADE_MS } : e,
  )

  let last = prev.lastLuminanceMs
  const order = fx
    .map((e, i) => ({ i, d: e.delayMs }))
    .filter(({ i }) => isLuminance(fx[i]!))
    .sort((a, b) => a.d - b.d || a.i - b.i)
  for (const { i } of order) {
    const cur = fx[i]!
    const abs = next.clockMs + cur.delayMs
    if (last !== null && abs < last + MIN_LUMINANCE_GAP_MS) {
      const delta = last + MIN_LUMINANCE_GAP_MS - abs
      const from = cur.delayMs
      // Shift the luminance effect and everything chained after it (silence, -1, unfreeze, capture).
      // Decay and other core effects of the same step keep their time.
      fx = fx.map((e) =>
        e.delayMs >= from && e.kind !== 'decay' && e.source !== 'core'
          ? { ...e, delayMs: e.delayMs + delta }
          : e,
      )
    }
    last = next.clockMs + fx[i]!.delayMs
  }

  return { state: { ...next, decay: floor, lastLuminanceMs: last }, effects: fx }
}

// ---- reducer ---------------------------------------------------------------------

function exitOut(): Out {
  return {
    state: initialState,
    effects: [
      { delayMs: 0, source: 'core', kind: 'stop-camera', reason: 'exit' },
      decayFx(0),
      stopAudioFx(),
      { delayMs: 0, source: 'core', kind: 'ui', op: 'navigate', to: 'sweet' },
    ],
  }
}

function shotValid(state: DirectorState, index: number): boolean {
  if (!Number.isInteger(index) || index !== state.shots) return false
  if (index <= 2) return state.phase === 'SWEET' || state.phase === 'UNEASE' || state.phase === 'BREACH'
  return index === 3 && state.phase === 'TAKEN'
}

function shotEffects(state: DirectorState, index: number): Effect[] {
  if (index === 1) {
    return [
      { delayMs: 0, source: 'core', kind: 'ui', op: 'chip', text: 'faces: 1' },
      audioFx('jingle-flat', 0.2),
      decayFx(0.05),
    ]
  }
  if (index === 3) {
    return [
      audioFx('shutter', SHUTTER_VOLUME[state.intensity]),
      { delayMs: 0, source: 'core', kind: 'stop-camera', reason: 'shot-4' },
    ]
  }
  return []
}

function step(state: DirectorState, input: Input): Out | null {
  switch (input.type) {
    case 'enter': {
      if (state.phase !== 'IDLE') return null
      const entered = enterBeat({ ...state, clockMs: 0 }, 0)
      return {
        state: entered.state,
        effects: [
          ...entered.effects,
          { delayMs: 0, source: 'core', kind: 'ui', op: 'consent', intensity: state.intensity, lines: CONSENT_LINES },
          audioFx('jingle', 0.2),
        ],
      }
    }
    case 'setIntensity':
      if (state.phase !== 'CONSENT') return null
      return { state: { ...state, intensity: input.intensity }, effects: [] }
    case 'start': {
      if (state.phase !== 'CONSENT') return null
      const entered = enterBeat({ ...state, clockMs: 8000 }, START_BEAT_INDEX)
      const rest = advance(entered.state)
      return { state: rest.state, effects: [...entered.effects, ...rest.effects] }
    }
    case 'tick': {
      if (!isPlaying(state.phase) || !Number.isFinite(input.dtMs) || input.dtMs < 0) return null
      const ticked = { ...state, clockMs: state.clockMs + input.dtMs }
      const blob = blobDue(ticked, state.clockMs)
      const advanced = advance(blob.state)
      return { state: advanced.state, effects: [...blob.effects, ...advanced.effects] }
    }
    case 'shot': {
      if (!shotValid(state, input.index)) return null
      const base: DirectorState = { ...state, shots: state.shots + 1 }
      const rest = advance(base)
      return { state: rest.state, effects: [...shotEffects(state, input.index), ...rest.effects] }
    }
    case 'flash': {
      if (state.phase === 'IDLE') return null
      return {
        state: { ...state, lastLuminanceMs: Math.max(state.lastLuminanceMs ?? state.clockMs, state.clockMs) },
        effects: [],
      }
    }
    case 'signal': {
      if (!isPlaying(state.phase)) return null
      if (input.name === 'smile' && input.value) return advance(state, true)
      if (input.name === 'blink' && input.value && state.phase === 'BREACH' && state.blob.nextAtMs !== null) {
        const stepped = blobStep(state, 0)
        const nextAtMs = stepped.state.blob.nextAtMs === null ? null : state.clockMs + BLOB_STEP_MS[state.intensity]
        const moved = { ...stepped.state, blob: { step: stepped.state.blob.step, nextAtMs } }
        const rest = advance(moved)
        return { state: rest.state, effects: [...stepped.effects, ...rest.effects] }
      }
      return { state, effects: [] }
    }
    default:
      return null
  }
}

export function reduce(state: DirectorState, input: Input): Out {
  if (input.type === 'exit') return exitOut()
  const out = step(state, input)
  if (out === null) return { state, effects: [] }
  if (out.state === state && out.effects.length === 0) return out
  return finalize(state, out.state, out.effects)
}
