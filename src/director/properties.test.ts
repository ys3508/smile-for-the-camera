import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { reduce } from './machine'
import { arbValidInputSequence, runDirector } from './testkit'
import { initialState } from './machine'
import type { DirectorState, Input } from './types'

const arbExtraInput: fc.Arbitrary<Input> = fc.oneof(
  fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 5000 }) }),
  fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 4 }) }),
  fc.constantFrom<Input>({ type: 'enter' }, { type: 'start' }, { type: 'flash' }, { type: 'exit' }),
)

describe('director properties', () => {
  // Feature: horror-director, Property 1: Reducer determinism
  // **Validates: Requirements 1.2**
  it('Property 1: same state and input give the same state and effects', () => {
    fc.assert(
      fc.property(arbValidInputSequence(40), arbExtraInput, (prefix, input) => {
        const steps = runDirector(prefix)
        const state = steps.length ? steps[steps.length - 1]!.state : initialState
        const a = reduce(state, input)
        const b = reduce(state, input)
        expect(a).toEqual(b)
      }),
      { numRuns: 100 },
    )
  })
})

function isPlain(value: unknown): boolean {
  if (value === null) return true
  const t = typeof value
  if (t === 'string' || t === 'number' || t === 'boolean') return true
  if (t !== 'object') return false
  if (Array.isArray(value)) return value.every(isPlain)
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return false
  return Object.values(value as Record<string, unknown>).every(isPlain)
}

describe('director effect properties', () => {
  // Feature: horror-director, Property 2: Effects are plain data
  // **Validates: Requirements 1.6**
  it('Property 2: every emitted effect is plain JSON-safe data', () => {
    fc.assert(
      fc.property(arbValidInputSequence(60), (inputs) => {
        for (const step of runDirector(inputs)) {
          for (const effect of step.effects) {
            expect(isPlain(effect)).toBe(true)
            expect(JSON.parse(JSON.stringify(effect))).toEqual(effect)
          }
        }
      }),
      { numRuns: 100 },
    )
  })
})

const arbConsentInput: fc.Arbitrary<Input> = fc.oneof(
  fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 60000 }) }),
  fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 4 }) }),
  fc.record({
    type: fc.constant('setIntensity' as const),
    intensity: fc.constantFrom('gentle' as const, 'full' as const),
  }),
  fc.constantFrom<Input>({ type: 'enter' }, { type: 'flash' }),
)

describe('director consent properties', () => {
  // Feature: horror-director, Property 5: CONSENT holds until start or exit
  // **Validates: Requirements 3.2**
  it('Property 5: CONSENT holds until start or exit', () => {
    fc.assert(
      fc.property(fc.array(arbConsentInput, { maxLength: 40 }), (inputs) => {
        let state = reduce(initialState, { type: 'enter' }).state
        expect(state.phase).toBe('CONSENT')
        for (const input of inputs) {
          const before = state
          state = reduce(state, input).state
          expect(state.phase).toBe('CONSENT')
          if (input.type === 'setIntensity') {
            expect(state).toEqual({ ...before, intensity: input.intensity })
          }
        }
      }),
      { numRuns: 100 },
    )
  })
})

describe('director intensity properties', () => {
  // Feature: horror-director, Property 6: Chosen intensity is stored and then frozen
  // **Validates: Requirements 3.4, 3.5**
  it('Property 6: setIntensity is stored in CONSENT and ignored in every later phase', () => {
    const arbSetIntensity: fc.Arbitrary<Input> = fc.record({
      type: fc.constant('setIntensity' as const),
      intensity: fc.constantFrom('gentle' as const, 'full' as const),
    })
    fc.assert(
      fc.property(
        fc.constantFrom('gentle' as const, 'full' as const),
        fc.array(fc.oneof(arbSetIntensity, arbExtraInput, arbConsentInput), { maxLength: 60 }),
        (chosen, rest) => {
          let state = reduce(initialState, { type: 'enter' }).state
          state = reduce(state, { type: 'setIntensity', intensity: chosen }).state
          expect(state.phase).toBe('CONSENT')
          expect(state.intensity).toBe(chosen)
          state = reduce(state, { type: 'start' }).state
          expect(state.intensity).toBe(chosen)
          for (const input of rest) {
            const before = state
            state = reduce(state, input).state
            if (input.type === 'setIntensity' && before.phase !== 'CONSENT') {
              expect(state.intensity).toBe(before.intensity)
            }
          }
        },
      ),
      { numRuns: 100 },
    )
  })
})

const PHASE_ORDER = ['IDLE', 'CONSENT', 'SWEET', 'UNEASE', 'BREACH', 'TAKEN', 'DEVELOP', 'RECEIPT']

describe('director phase monotonicity properties', () => {
  // Feature: horror-director, Property 7: Phase monotonicity
  // **Validates: Requirements 3.6, 17.2**
  it('Property 7: phase never decreases except via exit, and never skips after SWEET', () => {
    const arbAny: fc.Arbitrary<Input> = fc.oneof(
      arbExtraInput,
      arbConsentInput,
      fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 60000 }) }),
    )
    fc.assert(
      fc.property(fc.array(arbAny, { maxLength: 150 }), (inputs) => {
        let state = initialState
        for (const input of inputs) {
          const from = PHASE_ORDER.indexOf(state.phase)
          state = reduce(state, input).state
          const to = PHASE_ORDER.indexOf(state.phase)
          expect(to).toBeGreaterThanOrEqual(0)
          if (to < from) {
            expect(input.type).toBe('exit')
            expect(state.phase).toBe('IDLE')
          } else if (from >= PHASE_ORDER.indexOf('SWEET')) {
            expect(to - from).toBeLessThanOrEqual(1)
          }
        }
      }),
      { numRuns: 200 },
    )
  })
})

function invalidInputsFor(state: DirectorState): Input[] {
  const wrongShots: Input[] = [-1, 0, 1, 2, 3, 4, 7]
    .filter((i) => i !== state.shots)
    .map((index) => ({ type: 'shot', index }))
  const badShots: Input[] = [1.5, Number.NaN].map((index) => ({ type: 'shot', index }))
  if (state.phase === 'IDLE') {
    return [
      { type: 'start' },
      { type: 'tick', dtMs: 100 },
      { type: 'setIntensity', intensity: 'full' },
      { type: 'flash' },
      { type: 'signal', name: 'smile', value: true },
      ...wrongShots,
      { type: 'shot', index: 0 },
    ]
  }
  if (state.phase === 'CONSENT') {
    return [
      { type: 'enter' },
      { type: 'tick', dtMs: 100 },
      { type: 'signal', name: 'smile', value: true },
      { type: 'shot', index: 0 },
      ...wrongShots,
    ]
  }
  return [
    { type: 'enter' },
    { type: 'start' },
    { type: 'setIntensity', intensity: 'gentle' },
    { type: 'setIntensity', intensity: 'full' },
    { type: 'tick', dtMs: -1 },
    { type: 'tick', dtMs: Number.NaN },
    ...wrongShots,
    ...badShots,
  ]
}

describe('director invalid input properties', () => {
  // Feature: horror-director, Property 8: Invalid inputs are no-ops
  // **Validates: Requirements 3.8**
  it('Property 8: inputs invalid in the current phase return the same state and no effects', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant<Input[]>([]),
          fc.constant<Input[]>([{ type: 'enter' }]),
          arbValidInputSequence(60),
        ),
        fc.nat(),
        (prefix, pick) => {
          const steps = runDirector(prefix)
          const state = steps.length ? steps[steps.length - 1]!.state : initialState
          const candidates = invalidInputsFor(state)
          const input = candidates[pick % candidates.length]!
          const out = reduce(state, input)
          expect(out.state).toBe(state)
          expect(out.effects).toEqual([])
        },
      ),
      { numRuns: 200 },
    )
  })
})
const ALL_PHASES: readonly DirectorState['phase'][] = [
  'IDLE', 'CONSENT', 'SWEET', 'UNEASE', 'BREACH', 'TAKEN', 'DEVELOP', 'RECEIPT',
]
describe('director exit properties', () => {
  // Feature: horror-director, Property 9: Exit always returns to IDLE with its four effects
  // **Validates: Requirements 4.1, 4.2, 4.6, 17.3**
  it('Property 9: exit from every phase and intensity returns IDLE with stop-camera, decay 0, audio stop, navigate sweet', () => {
    // Hand-built states cover every phase (TAKEN+ cannot be reached by stepping yet).
    const arbHandBuilt: fc.Arbitrary<DirectorState> = fc
      .record({
        phase: fc.constantFrom(...ALL_PHASES),
        intensity: fc.constantFrom('gentle' as const, 'full' as const),
        clockMs: fc.integer({ min: 0, max: 200_000 }),
        beat: fc.integer({ min: 0, max: 11 }),
        shots: fc.integer({ min: 0, max: 4 }),
        decay: fc.double({ min: 0, max: 1, noNaN: true }),
        suddenRuns: fc.constantFrom(0 as const, 1 as const),
      })
      .map((r) => ({
        ...initialState,
        ...r,
        beat: r.phase === 'IDLE' ? -1 : r.beat,
        mode: 'other' as const,
      }))
    const arbReached: fc.Arbitrary<DirectorState> = fc
      .tuple(arbValidInputSequence(80), fc.constantFrom('gentle' as const, 'full' as const))
      .map(([inputs, intensity]) => {
        const steps = runDirector(inputs)
        const s = steps.length ? steps[steps.length - 1]!.state : initialState
        return { ...s, intensity }
      })
    fc.assert(
      fc.property(fc.oneof(arbHandBuilt, arbReached), (state) => {
        const out = reduce(state, { type: 'exit' })
        expect(out.state.phase).toBe('IDLE')
        expect(out.effects.some((e) => e.kind === 'stop-camera' && e.reason === 'exit')).toBe(true)
        expect(out.effects.some((e) => e.kind === 'decay' && e.value === 0)).toBe(true)
        expect(out.effects.some((e) => e.kind === 'audio' && e.sound === 'stop')).toBe(true)
        expect(
          out.effects.some((e) => e.kind === 'ui' && e.op === 'navigate' && e.to === 'sweet'),
        ).toBe(true)
      }),
      { numRuns: 200 },
    )
  })
  it('Property 9: every phase and both intensities are covered explicitly', () => {
    for (const phase of ALL_PHASES) {
      for (const intensity of ['gentle', 'full'] as const) {
        const out = reduce({ ...initialState, phase, intensity }, { type: 'exit' })
        expect(out.state.phase).toBe('IDLE')
        expect(out.effects.map((e) => e.kind)).toEqual(['stop-camera', 'decay', 'audio', 'ui'])
      }
    }
  })
})

describe('director booth gating properties', () => {
  // Feature: horror-director, Property 10: No booth effect before start
  // **Validates: Requirements 5.3**
  it('Property 10: no booth effect is emitted before start is received', () => {
    const arbNoStart: fc.Arbitrary<Input> = fc.oneof(
      arbExtraInput,
      arbConsentInput,
      fc.constantFrom<Input>({ type: 'enter' }, { type: 'exit' }, { type: 'flash' }),
    )
    fc.assert(
      fc.property(fc.array(arbNoStart, { maxLength: 100 }), (inputs) => {
        let state = initialState
        for (const input of inputs) {
          if (input.type === 'start') continue
          const out = reduce(state, input)
          expect(out.effects.some((e) => e.kind === 'booth')).toBe(false)
          state = out.state
        }
      }),
      { numRuns: 100 },
    )
  })
})

describe('director sweet mode properties', () => {
  // Feature: horror-director, Property 38: Sweet mode emits no horror effect
  // **Validates: Requirements 17.9**
  it('Property 38: in sweet mode, inputs other than enter/exit emit nothing and keep the state', () => {
    const arbNonEnterExit: fc.Arbitrary<Input> = fc.oneof(
      arbExtraInput,
      arbConsentInput,
      fc.constantFrom<Input>({ type: 'start' }, { type: 'flash' }),
    ).filter((i) => i.type !== 'enter' && i.type !== 'exit')
    fc.assert(
      fc.property(fc.array(arbNonEnterExit, { maxLength: 100 }), (inputs) => {
        expect(initialState.mode).toBe('sweet')
        expect(initialState.phase).toBe('IDLE')
        let state = initialState
        for (const input of inputs) {
          const out = reduce(state, input)
          expect(out.effects).toEqual([])
          expect(out.state).toEqual(state)
          state = out.state
        }
      }),
      { numRuns: 100 },
    )
  })

  it('Property 38: sequences without enter never emit horror effects (only exit resets)', () => {
    const arbNoEnter: fc.Arbitrary<Input> = fc.oneof(
      arbExtraInput,
      arbConsentInput,
      fc.constantFrom<Input>({ type: 'start' }, { type: 'flash' }, { type: 'exit' }),
    ).filter((i) => i.type !== 'enter')
    fc.assert(
      fc.property(fc.array(arbNoEnter, { maxLength: 100 }), (inputs) => {
        let state = initialState
        for (const input of inputs) {
          const out = reduce(state, input)
          if (input.type === 'exit') {
            expect(out.effects.map((e) => e.kind)).toEqual(['stop-camera', 'decay', 'audio', 'ui'])
          } else {
            expect(out.effects).toEqual([])
          }
          state = out.state
        }
      }),
      { numRuns: 100 },
    )
  })
})
