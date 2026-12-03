// Test helpers for the Director: virtual-clock runner and fast-check arbitraries.
// Imported only from tests, never from production code.
import fc from 'fast-check'
import { initialState, reduce } from './machine'
import type { Beat, DirectorState, Effect, EventContext, HorrorEvent, Input, Intensity, Phase } from './types'

export interface Step {
  state: DirectorState
  effects: Effect[]
}

/** Folds `reduce` over the inputs from `initialState`. No timers. */
export function runDirector(inputs: readonly Input[], from: DirectorState = initialState): Step[] {
  const steps: Step[] = []
  let state = from
  for (const input of inputs) {
    const out = reduce(state, input)
    state = out.state
    steps.push({ state: out.state, effects: out.effects })
  }
  return steps
}

export const arbIntensity: fc.Arbitrary<Intensity> = fc.constantFrom('gentle', 'full')

const arbSignal: fc.Arbitrary<Input> = fc.record({
  type: fc.constant('signal' as const),
  name: fc.constantFrom('smile' as const, 'blink' as const, 'facePresent' as const),
  value: fc.boolean(),
})

const arbTick: fc.Arbitrary<Input> = fc.record({
  type: fc.constant('tick' as const),
  dtMs: fc.integer({ min: 0, max: 5000 }),
})

/** A `shot` input with an index that is usually plausible (0..3). */
const arbShot: fc.Arbitrary<Input> = fc.record({
  type: fc.constant('shot' as const),
  index: fc.integer({ min: 0, max: 3 }),
})

const arbMidInput: fc.Arbitrary<Input> = fc.oneof(
  { weight: 6, arbitrary: arbTick },
  { weight: 3, arbitrary: arbShot },
  { weight: 3, arbitrary: arbSignal },
  { weight: 1, arbitrary: fc.constant<Input>({ type: 'flash' }) },
  { weight: 1, arbitrary: fc.constant<Input>({ type: 'exit' }) },
)

/**
 * Sequences biased toward reachable ones: enter, optional setIntensity, start,
 * then interleaved tick/shot/signal/flash/exit.
 */
export function arbValidInputSequence(maxLen: number): fc.Arbitrary<Input[]> {
  return fc
    .tuple(
      fc.option(arbIntensity, { nil: undefined }),
      fc.array(arbMidInput, { maxLength: Math.max(0, maxLen) }),
    )
    .map(([intensity, rest]) => {
      const head: Input[] = [{ type: 'enter' }]
      if (intensity) head.push({ type: 'setIntensity', intensity })
      head.push({ type: 'start' })
      return [...head, ...rest].slice(0, Math.max(0, maxLen))
    })
}

const PHASES: readonly Phase[] = [
  'IDLE', 'CONSENT', 'SWEET', 'UNEASE', 'BREACH', 'TAKEN', 'DEVELOP', 'RECEIPT',
]
const BEAT_IDS: readonly Beat['id'][] = [
  '0:00', '0:08', '0:14', '0:22', '0:30', '0:38', '0:44', '0:54', '1:06', '1:13', '1:19', '1:31',
]

/** Contexts an event may be run with: its own phases, any intensity it allows. */
export function arbEventContext(event: HorrorEvent): fc.Arbitrary<EventContext> {
  const phases = (Array.isArray(event.phase) ? event.phase : [event.phase]) as readonly Phase[]
  const intensities: readonly Intensity[] = event.intensity === 'both' ? ['gentle', 'full'] : [event.intensity]
  return fc
    .record({
      intensity: fc.constantFrom(...intensities),
      beat: fc.constantFrom(...BEAT_IDS),
      trigger: fc.constantFrom('enter' as const, 'step' as const),
      phase: fc.constantFrom(...phases),
      clockMs: fc.integer({ min: 0, max: 100_000 }),
      shots: fc.integer({ min: 0, max: 4 }),
      step: fc.integer({ min: 0, max: 3 }),
    })
    .map(({ intensity, beat, trigger, phase, clockMs, shots, step }): EventContext => ({
      intensity,
      beat,
      trigger,
      state: {
        ...initialState,
        phase: PHASES.includes(phase) ? phase : 'UNEASE',
        mode: 'other',
        intensity,
        clockMs,
        shots,
        blob: { step, nextAtMs: null },
      },
    }))
}

/**
 * Drives a full session through to RECEIPT with three user shots:
 * enter, setIntensity, start, then ticks with shot 0..2 interleaved.
 * (The director's own fourth capture comes from its effects, not from here.)
 */
export function runFullSession(intensity: Intensity, tickMs = 500, totalMs = 120_000): Step[] {
  const inputs: Input[] = [{ type: 'enter' }, { type: 'setIntensity', intensity }, { type: 'start' }]
  const shotAt = [14_000, 22_000, 38_000]
  let t = 0
  let shot = 0
  while (t < totalMs) {
    inputs.push({ type: 'tick', dtMs: tickMs })
    t += tickMs
    if (shot < 3 && t >= shotAt[shot]!) {
      inputs.push({ type: 'shot', index: shot })
      shot += 1
    }
  }
  return runDirector(inputs)
}
