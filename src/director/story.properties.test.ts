import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { SOUND_NAMES } from '../audio/sounds'
import { initialState, reduce } from './machine'
import { BEATS, BLOB_STEPS, BLOB_STEP_MS, FADE_MS, SILENCE_MS, GENTLE_VOLUME_CAP, MIN_LUMINANCE_GAP_MS, SHUTTER_VOLUME } from './timeline'
import type { DirectorState, Effect, Input, Intensity } from './types'

function run(state: DirectorState, input: Input): DirectorState {
  return reduce(state, input).state
}

describe('director story properties', () => {
  // Feature: horror-director, Property 3: Signal arriving before a beat's target time advances early
  // **Validates: Requirements 2.4**
  it('Property 3: an early advance signal enters the beat at that input and lifts the clock to atMs', () => {
    // Signal-gated beats: 0:22 (shot), 0:30 (shot), 0:38 (smile).
    const arbTarget = fc.constantFrom(3, 4, 5)
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    const arbFrac = fc.double({ min: 0, max: 0.999, noNaN: true })
    fc.assert(
      fc.property(arbTarget, arbIntensity, fc.array(arbFrac, { minLength: 3, maxLength: 3 }), (target, intensity, fracs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        s = run(s, { type: 'tick', dtMs: BEATS[2]!.atMs - s.clockMs })
        expect(s.beat).toBe(2)
        // Wait a random time (staying before `limit`), return the new state.
        const wait = (st: DirectorState, limit: number, f: number): DirectorState =>
          run(st, { type: 'tick', dtMs: Math.floor((limit - st.clockMs) * f) })
        // Shots needed before the target beat: shot k enters beat k+2 early for k = 1, 2.
        const shotsBefore = target === 5 ? 3 : target - 3
        for (let k = 0; k < shotsBefore; k++) {
          const nextBeat = BEATS[s.beat + 1]!
          s = wait(s, nextBeat.atMs, fracs[k]!)
          s = run(s, { type: 'shot', index: s.shots })
        }
        const beat = BEATS[target]!
        expect(s.beat).toBe(target - 1)
        s = wait(s, beat.atMs, fracs[2]!)
        expect(s.clockMs).toBeLessThan(beat.atMs)
        const before = s
        const signal: Input =
          beat.advance === 'smile'
            ? { type: 'signal', name: 'smile', value: true }
            : { type: 'shot', index: before.shots }
        const out = reduce(before, signal)
        expect(out.state.beat).toBe(target)
        expect(out.state.clockMs).toBe(Math.max(before.clockMs, beat.atMs))
        expect(out.state.decay).toBe(beat.decay)
      }),
      { numRuns: 100 },
    )
  })
})

describe('director beat entry decay', () => {
  // Feature: horror-director, Property 4: Every beat entry carries its decay value
  // **Validates: Requirements 2.6**
  it('Property 4: every step that enters a beat emits a decay effect equal to that beat decay', () => {
    const arbInput = fc.oneof(
      fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 20000 }) }),
      fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 3 }) }),
      fc.record({
        type: fc.constant('signal' as const),
        name: fc.constantFrom('smile' as const, 'blink' as const, 'facePresent' as const),
        value: fc.boolean(),
      }),
      fc.constant({ type: 'flash' as const }),
    )
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    fc.assert(
      fc.property(arbIntensity, fc.array(arbInput, { maxLength: 60 }), (intensity, inputs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        for (const input of inputs) {
          const out = reduce(s, input as Input)
          if (out.state.beat > s.beat) {
            const beat = BEATS[out.state.beat]!
            const decays = out.effects.filter((e) => e.kind === 'decay')
            expect(decays.some((e) => e.kind === 'decay' && e.value === beat.decay)).toBe(true)
          }
          s = out.state
        }
      }),
      { numRuns: 200 },
    )
  })
})

const arbSessionInput = fc.oneof(
  { weight: 5, arbitrary: fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 15000 }) }) },
  { weight: 2, arbitrary: fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 3 }) }) },
  {
    weight: 3,
    arbitrary: fc.record({
      type: fc.constant('signal' as const),
      name: fc.constantFrom('smile' as const, 'blink' as const, 'facePresent' as const),
      value: fc.boolean(),
    }),
  },
  { weight: 1, arbitrary: fc.constant({ type: 'flash' as const }) },
)

/** Drives a Gentle session with random inputs, then to the end; calls `check` on every step's effects. */
function driveGentleSession(
  inputs: Input[],
  check: (effects: Effect[]) => void,
  intensity: Intensity = 'gentle',
): void {
  let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
  for (const input of inputs) {
    const out = reduce(s, input)
    check(out.effects)
    s = out.state
  }
  // Drive to the end so late beats (TAKEN) are always exercised.
  for (let i = 0; i < 12; i++) {
    for (const input of [
      { type: 'tick', dtMs: 10000 },
      { type: 'shot', index: s.shots },
      { type: 'signal', name: 'smile', value: true },
      { type: 'signal', name: 'blink', value: true },
    ] as Input[]) {
      const out = reduce(s, input)
      check(out.effects)
      s = out.state
    }
  }
}

describe('director gentle suppression', () => {
  // Feature: horror-director, Property 11: Gentle suppresses every sudden effect
  // **Validates: Requirements 5.4, 17.4**
  it('Property 11: in Gentle no emitted effect has sudden: true', () => {
    fc.assert(
      fc.property(fc.array(arbSessionInput, { maxLength: 120 }), (inputs) => {
        driveGentleSession(inputs as Input[], (effects) => {
          expect(effects.some((e) => e.sudden === true)).toBe(false)
        })
      }),
      { numRuns: 100 },
    )
  })

  // Feature: horror-director, Property 12: Gentle caps every audio volume
  // **Validates: Requirements 5.5**
  it('Property 12: in Gentle every audio effect has volume <= GENTLE_VOLUME_CAP', () => {
    fc.assert(
      fc.property(fc.array(arbSessionInput, { maxLength: 120 }), (inputs) => {
        driveGentleSession(inputs as Input[], (effects) => {
          for (const e of effects) {
            if (e.kind === 'audio') expect(e.volume).toBeLessThanOrEqual(GENTLE_VOLUME_CAP)
          }
        })
      }),
      { numRuns: 100 },
    )
  })
})

describe('director sudden effect budget', () => {
  // Feature: horror-director, Property 13: At most one sudden effect per session, and only from peak-blackout in Full
  // **Validates: Requirements 5.6, 17.5**
  it('Property 13: sudden effects come from at most one peak-blackout run, and only in Full', () => {
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    fc.assert(
      fc.property(arbIntensity, fc.array(arbSessionInput, { maxLength: 150 }), (intensity, inputs) => {
        let runs = 0
        driveGentleSession(
          inputs as Input[],
          (effects) => {
            const sudden = effects.filter((e) => e.sudden === true)
            if (sudden.length === 0) return
            runs++
            expect(intensity).toBe('full')
            for (const e of sudden) expect(e.source).toBe('peak-blackout')
          },
          intensity,
        )
        expect(runs).toBeLessThanOrEqual(1)
      }),
      { numRuns: 100 },
    )
  })
})

describe('director closed effect vocabulary', () => {
  // Feature: horror-director, Property 14: Closed effect vocabulary excludes burst and screamer kinds
  // **Validates: Requirements 5.8, 5.11**
  it('Property 14: effect kinds, sounds and op names stay inside the closed vocabulary', () => {
    const kinds = new Set(['ui', 'decay', 'audio', 'booth', 'compositor', 'stop-camera'])
    const sounds = new Set<string>(SOUND_NAMES)
    const banned = /burst|screamer|alert|confirm|permission|dialog|leak/i
    const boothOps = new Set(['capture', 'setThumbnail', 'setPrint'])
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    fc.assert(
      fc.property(arbIntensity, fc.array(arbSessionInput, { maxLength: 150 }), (intensity, inputs) => {
        driveGentleSession(
          inputs as Input[],
          (effects) => {
            for (const e of effects) {
              expect(kinds.has(e.kind)).toBe(true)
              if (e.kind === 'audio') expect(sounds.has(e.sound)).toBe(true)
              if (e.kind === 'ui' || e.kind === 'booth' || e.kind === 'compositor') {
                expect(banned.test(e.op)).toBe(false)
              }
              if (e.kind === 'booth') expect(boothOps.has(e.op)).toBe(true)
            }
          },
          intensity,
        )
      }),
      { numRuns: 100 },
    )
  })
})

describe('director luminance spacing', () => {
  // Feature: horror-director, Property 15: Luminance effects are spaced and faded
  // **Validates: Requirements 5.9, 17.10**
  it('Property 15: ui fades last >= FADE_MS and luminance events are >= MIN_LUMINANCE_GAP_MS apart', () => {
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    // Flashes are weighted up so some land near the peak (the long ticks reach it quickly).
    const arbInput = fc.oneof(
      { weight: 4, arbitrary: fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 8000 }) }) },
      { weight: 2, arbitrary: fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 3 }) }) },
      { weight: 2, arbitrary: fc.record({ type: fc.constant('signal' as const), name: fc.constantFrom('smile' as const, 'blink' as const), value: fc.boolean() }) },
      { weight: 3, arbitrary: fc.constant({ type: 'flash' as const }) },
    )
    fc.assert(
      fc.property(arbIntensity, fc.array(arbInput, { maxLength: 150 }), (intensity, inputs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        const times: number[] = []
        const step = (input: Input) => {
          const out = reduce(s, input)
          if (input.type === 'flash' && s.phase !== 'IDLE') times.push(out.state.clockMs)
          const lum = out.effects
            .filter((e) => (e.kind === 'ui' && e.op === 'fade') || (e.kind === 'booth' && e.op === 'capture'))
            .map((e) => out.state.clockMs + e.delayMs)
            .sort((a, b) => a - b)
          for (const e of out.effects) if (e.kind === 'ui' && e.op === 'fade') expect(e.ms).toBeGreaterThanOrEqual(FADE_MS)
          for (const t of lum) {
            for (const prior of times) expect(Math.abs(t - prior)).toBeGreaterThanOrEqual(MIN_LUMINANCE_GAP_MS)
            times.push(t)
          }
          s = out.state
        }
        for (const input of inputs as Input[]) step(input)
        for (let i = 0; i < 12; i++) {
          for (const input of [
            { type: 'tick', dtMs: 10000 },
            { type: 'shot', index: s.shots },
            { type: 'flash' },
            { type: 'signal', name: 'smile', value: true },
          ] as Input[]) step(input)
        }
      }),
      { numRuns: 200 },
    )
  })
})

describe('director gentle peak', () => {
  // Feature: horror-director, Property 16: Gentle still completes the peak beat with peak-dim
  // **Validates: Requirements 5.10, 10.10, 17.7**
  it('Property 16: Gentle sequences reaching TAKEN emit peak-dim, no peak-blackout, no silence, and the auto-fourth capture', () => {
    fc.assert(
      fc.property(fc.array(arbSessionInput, { maxLength: 120 }), (inputs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity: 'gentle' }), { type: 'start' })
        const all: Effect[] = []
        let reachedTaken = false
        const step = (input: Input) => {
          const out = reduce(s, input)
          all.push(...out.effects)
          s = out.state
          if (s.phase === 'TAKEN') reachedTaken = true
        }
        for (const input of inputs as Input[]) step(input)
        for (let i = 0; i < 12; i++) {
          for (const input of [
            { type: 'tick', dtMs: 10000 },
            { type: 'shot', index: s.shots },
            { type: 'signal', name: 'smile', value: true },
            { type: 'signal', name: 'blink', value: true },
          ] as Input[]) step(input)
        }
        expect(reachedTaken).toBe(true)
        expect(all.some((e) => e.source === 'peak-dim')).toBe(true)
        expect(all.some((e) => e.source === 'peak-blackout')).toBe(false)
        expect(all.some((e) => e.kind === 'audio' && e.sound === 'silence')).toBe(false)
        expect(all.some((e) => e.kind === 'booth' && e.op === 'capture' && e.shot === 4)).toBe(true)
      }),
      { numRuns: 100 },
    )
  })
})
describe('director full peak', () => {
  // Feature: horror-director, Property 17: Full completes the peak beat with peak-blackout
  // **Validates: Requirements 10.9, 17.8**
  it('Property 17: Full sequences reaching TAKEN emit the blackout fade and silence, no peak-dim, and capture after the silence', () => {
    fc.assert(
      fc.property(fc.array(arbSessionInput, { maxLength: 120 }), (inputs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity: 'full' }), { type: 'start' })
        const all: Effect[] = []
        let reachedTaken = false
        const step = (input: Input) => {
          const out = reduce(s, input)
          all.push(...out.effects)
          s = out.state
          if (s.phase === 'TAKEN') reachedTaken = true
        }
        for (const input of inputs as Input[]) step(input)
        for (let i = 0; i < 12; i++) {
          for (const input of [
            { type: 'tick', dtMs: 10000 },
            { type: 'shot', index: s.shots },
            { type: 'signal', name: 'smile', value: true },
            { type: 'signal', name: 'blink', value: true },
          ] as Input[]) step(input)
        }
        expect(reachedTaken).toBe(true)
        const fade = all.find((e) => e.source === 'peak-blackout' && e.kind === 'ui' && e.op === 'fade')
        const silence = all.find((e) => e.source === 'peak-blackout' && e.kind === 'audio' && e.sound === 'silence')
        const capture = all.find((e) => e.kind === 'booth' && e.op === 'capture' && e.shot === 4)
        expect(fade).toBeDefined()
        expect(silence).toBeDefined()
        expect(all.some((e) => e.source === 'peak-dim')).toBe(false)
        expect(capture).toBeDefined()
        expect(capture!.delayMs).toBeGreaterThanOrEqual(silence!.delayMs + SILENCE_MS)
      }),
      { numRuns: 100 },
    )
  })
})

describe('director timed fallback', () => {
  // Feature: horror-director, Property 18: Timed fallback never short-circuits a signal-gated beat
  // **Validates: Requirements 6.3**
  it('Property 18: with no signal inputs, signal-gated beats are entered only once clockMs >= atMs', () => {
    const gated = new Set(BEATS.map((b, i) => (b.advance === 'smile' || b.needsBlobArrival ? i : -1)).filter((i) => i >= 0))
    const arbInput = fc.oneof(
      { weight: 4, arbitrary: fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 6000 }) }) },
      { weight: 2, arbitrary: fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 3 }) }) },
      { weight: 1, arbitrary: fc.constant({ type: 'flash' as const }) },
    )
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    fc.assert(
      fc.property(arbIntensity, fc.array(arbInput, { maxLength: 150 }), (intensity, inputs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        const step = (input: Input) => {
          const out = reduce(s, input)
          for (let b = s.beat + 1; b <= out.state.beat; b++) {
            if (gated.has(b)) expect(out.state.clockMs).toBeGreaterThanOrEqual(BEATS[b]!.atMs)
          }
          s = out.state
        }
        for (const input of inputs as Input[]) step(input)
        for (let i = 0; i < 20; i++) {
          step({ type: 'shot', index: s.shots })
          step({ type: 'tick', dtMs: 5000 })
        }
      }),
      { numRuns: 100 },
    )
  })
})

describe('director timer-only playability', () => {
  // Feature: horror-director, Property 19: The chapter is fully playable on timers alone
  // **Validates: Requirements 6.6**
  it('Property 19: with no signals the chapter reaches RECEIPT with three user shots plus one director capture', () => {
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    const arbTick = fc.integer({ min: 1, max: 2000 })
    // Per-shot absolute clock times (ms) at which the user presses the shutter.
    const arbShotTimes = fc.tuple(
      fc.integer({ min: 0, max: 30_000 }),
      fc.integer({ min: 0, max: 30_000 }),
      fc.integer({ min: 0, max: 30_000 }),
    )
    fc.assert(
      fc.property(arbIntensity, arbTick, arbShotTimes, (intensity, tickMs, shotTimes) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        let userShots = 0
        let directorCaptures = 0
        let pendingFourth = false
        let reached = false
        const step = (input: Input) => {
          const before = s
          const out = reduce(s, input)
          s = out.state
          if (input.type === 'shot' && s.shots > before.shots) userShots++
          for (const e of out.effects) {
            if (e.kind === 'booth' && e.op === 'capture' && e.shot === 4) {
              directorCaptures++
              pendingFourth = true
            }
          }
          if (s.phase === 'RECEIPT') reached = true
        }
        for (let i = 0; i < 100_000 && !reached; i++) {
          step({ type: 'tick', dtMs: tickMs })
          if (pendingFourth) {
            // The Runtime would generate this from onShot after the booth capture.
            pendingFourth = false
            step({ type: 'shot', index: 3 })
          }
          if (s.shots < 3 && s.clockMs >= shotTimes[s.shots]!) step({ type: 'shot', index: s.shots })
        }
        expect(reached).toBe(true)
        expect(userShots).toBe(4)
        expect(s.shots).toBe(4)
        expect(directorCaptures).toBe(1)
      }),
      { numRuns: 100 },
    )
  })
})

describe('director no abnormal element early', () => {
  // Feature: horror-director, Property 23: No abnormal element before shot 2
  // **Validates: Requirements 9.10**
  it('Property 23: while fewer than 2 shots are recorded no step emits an abnormal effect', () => {
    const arbInput = fc.oneof(
      fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 20000 }) }),
      fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 3 }) }),
      fc.record({
        type: fc.constant('signal' as const),
        name: fc.constantFrom('smile' as const, 'blink' as const, 'facePresent' as const),
        value: fc.boolean(),
      }),
      fc.constant({ type: 'flash' as const }),
    )
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    // The 0:22 beat entry (design table: decay 0.05) fires when shot 1 is recorded; it is the only
    // decay allowed below 2 shots. Any other decay > 0 is abnormal.
    const isAbnormal = (e: Effect): boolean => {
      if (e.kind === 'decay') return e.value > BEATS[3]!.decay
      if (e.kind === 'compositor') return true
      if (e.kind === 'booth') return e.op === 'setThumbnail' || e.op === 'setPrint' || e.op === 'capture'
      if (e.kind === 'ui') {
        if (e.op === 'chip' || e.op === 'countdown' || e.op === 'fade') return true
        if (e.op === 'kaomoji') return e.text !== '(>ᴗ<)'
        if (e.op === 'prompt') return e.text !== 'Smile for the camera'
      }
      return false
    }
    fc.assert(
      fc.property(arbIntensity, fc.array(arbInput, { maxLength: 60 }), (intensity, inputs) => {
        let s = run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity })
        const first = reduce(s, { type: 'start' })
        s = first.state
        const check = (out: { state: DirectorState; effects: Effect[] }) => {
          if (out.state.shots < 2) expect(out.effects.filter(isAbnormal)).toEqual([])
        }
        check(first)
        for (const input of inputs) {
          const out = reduce(s, input as Input)
          check(out)
          s = out.state
        }
      }),
      { numRuns: 100 },
    )
  })
})
describe('director lowercase copy', () => {
  // Feature: horror-director, Property 24: Non-fiction copy is lowercase with no exclamation marks from UNEASE on
  // **Validates: Requirements 9.11**
  it('Property 24: from UNEASE on, non-fiction prompts and chips are lowercase with no "!"', () => {
    const arbInput = fc.oneof(
      fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 20000 }) }),
      fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 3 }) }),
      fc.record({
        type: fc.constant('signal' as const),
        name: fc.constantFrom('smile' as const, 'blink' as const, 'facePresent' as const),
        value: fc.boolean(),
      }),
      fc.constant({ type: 'flash' as const }),
    )
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    const LATE = ['UNEASE', 'BREACH', 'TAKEN', 'DEVELOP', 'RECEIPT']
    const check = (out: { state: DirectorState; effects: Effect[] }) => {
      if (!LATE.includes(out.state.phase)) return
      for (const e of out.effects) {
        if (e.kind !== 'ui') continue
        let text: string | null = null
        if (e.op === 'prompt' && !e.fiction) text = e.text
        else if (e.op === 'chip') text = e.text
        if (text === null) continue
        expect(text).toBe(text.toLowerCase())
        expect(text).not.toContain('!')
      }
    }
    fc.assert(
      fc.property(arbIntensity, fc.array(arbInput, { maxLength: 80 }), (intensity, inputs) => {
        let s = run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity })
        const first = reduce(s, { type: 'start' })
        check(first)
        s = first.state
        for (const input of inputs) {
          const out = reduce(s, input as Input)
          check(out)
          s = out.state
        }
      }),
      { numRuns: 200 },
    )
  })
})

describe('director the-escape thumbnail and print', () => {
  // Feature: horror-director, Property 25: The-escape clears the thumbnail but keeps the print shaded
  // **Validates: Requirements 10.1, 10.2, 17.12**
  it('Property 25: sessions passing the-escape clean thumbnail 3 and leave print 3 at shade 3', () => {
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    fc.assert(
      fc.property(arbIntensity, fc.array(arbSessionInput, { maxLength: 120 }), (intensity, inputs) => {
        const all: Effect[] = []
        driveGentleSession(inputs as Input[], (effects) => all.push(...effects), intensity)
        if (!all.some((e) => e.source === 'the-escape')) return
        expect(
          all.some(
            (e) => e.kind === 'booth' && e.op === 'setThumbnail' && e.index === 2 && 'clean' in e.image && e.image.clean,
          ),
        ).toBe(true)
        const prints = all.filter((e) => e.kind === 'booth' && e.op === 'setPrint' && e.index === 2)
        const last = prints[prints.length - 1]
        expect(last).toBeDefined()
        expect(last!.source).toBe('thumbnail-reveal')
        expect(last).toMatchObject({ image: { shade: 3 } })
        expect(prints.some((e) => e.kind === 'booth' && e.op === 'setPrint' && 'clean' in e.image)).toBe(false)
      }),
      { numRuns: 100 },
    )
  })
})
describe('director blob steps', () => {
  // Feature: horror-director, Property 26: Blob steps are sequential, one knock per step
  // **Validates: Requirements 10.3**
  it('Property 26: blob steps run 1..BLOB_STEPS in order, each with exactly one the-escape knock', () => {
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    fc.assert(
      fc.property(arbIntensity, fc.array(arbSessionInput, { maxLength: 120 }), (intensity, inputs) => {
        const steps: number[] = []
        driveGentleSession(
          inputs as Input[],
          (effects) => {
            const blobs = effects.filter((e) => e.kind === 'ui' && e.op === 'blob' && e.step >= 1)
            const knocks = effects.filter((e) => e.kind === 'audio' && e.source === 'the-escape' && e.sound === 'knock')
            expect(knocks.length).toBe(blobs.length)
            for (const b of blobs) if (b.kind === 'ui' && b.op === 'blob') steps.push(b.step)
          },
          intensity,
        )
        expect(steps).toEqual(Array.from({ length: steps.length }, (_, i) => i + 1))
        expect(steps.length).toBeLessThanOrEqual(BLOB_STEPS)
      }),
      { numRuns: 100 },
    )
  })
})
describe('director blob step interval', () => {
  // Feature: horror-director, Property 27: Blob step interval is bounded by intensity
  // **Validates: Requirements 10.4**
  it('Property 27: without blink, blob steps are at least BLOB_STEP_MS apart; a blink steps at most once per input', () => {
    expect(BLOB_STEP_MS.gentle).toBe(1500)
    expect(BLOB_STEP_MS.full).toBeLessThan(BLOB_STEP_MS.gentle)
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    fc.assert(
      fc.property(arbIntensity, fc.array(arbSessionInput, { maxLength: 120 }), (intensity, inputs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        let last: number | null = null
        const all: Input[] = [...(inputs as Input[])]
        for (let i = 0; i < 12; i++) {
          all.push(
            { type: 'tick', dtMs: 10000 },
            { type: 'shot', index: 0 },
            { type: 'signal', name: 'smile', value: true },
            { type: 'tick', dtMs: 700 },
          )
        }
        for (const input of all) {
          const out = reduce(s, input)
          const isBlink = input.type === 'signal' && input.name === 'blink' && input.value
          const times: number[] = []
          for (const e of out.effects) {
            if (e.kind === 'ui' && e.op === 'blob' && e.step >= 2) times.push(s.clockMs + e.delayMs)
          }
          if (isBlink) expect(times.length).toBeLessThanOrEqual(1)
          for (const t of times) {
            if (last !== null && !isBlink) expect(t - last).toBeGreaterThanOrEqual(BLOB_STEP_MS[intensity])
            last = t
          }
          s = out.state
        }
      }),
      { numRuns: 100 },
    )
  })
})
describe('director four-capture rule', () => {
  // Feature: horror-director, Property 28: Exactly one capture effect per session, from auto-fourth-shot only
  // **Validates: Requirements 10.12, 11.9, 14.9, 17.6**
  it('Property 28: a session reaching RECEIPT has three shots plus exactly one auto-fourth-shot capture', () => {
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    fc.assert(
      fc.property(arbIntensity, fc.array(arbSessionInput, { maxLength: 120 }), (intensity, inputs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        const captures: Effect[] = []
        const step = (input: Input) => {
          const out = reduce(s, input)
          captures.push(...out.effects.filter((e) => e.kind === 'booth' && e.op === 'capture'))
          s = out.state
        }
        // Only the three user shots (indices 0..2) are fed; shot 4 is the director's own capture.
        for (const input of inputs as Input[]) {
          if (input.type === 'shot' && input.index > 2) continue
          step(input)
        }
        for (let i = 0; i < 12; i++) {
          step({ type: 'tick', dtMs: 10000 })
          if (s.shots < 3) step({ type: 'shot', index: s.shots })
          step({ type: 'signal', name: 'smile', value: true })
          step({ type: 'signal', name: 'blink', value: true })
        }
        if (s.phase !== 'RECEIPT') return
        expect(s.shots).toBeGreaterThanOrEqual(3)
        expect(captures.length).toBe(1)
        expect(captures[0]!.source).toBe('auto-fourth-shot')
        expect(Math.min(s.shots, 3) + captures.length).toBe(4)
      }),
      { numRuns: 100 },
    )
  })
})
describe('director shot 4 shutter', () => {
  // Feature: horror-director, Property 30: Shot 4 gets the right shutter volume and immediate camera stop
  // **Validates: Requirements 10.13, 10.14**
  it('Property 30: recording shot index 3 emits shutter at the intensity volume and a shot-4 stop-camera in the same step', () => {
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    const volumes: Record<string, number> = {}
    fc.assert(
      fc.property(arbIntensity, fc.integer({ min: 0, max: 49 }), (intensity, extra) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        for (let i = 0; i < 12 && s.phase !== 'TAKEN'; i++) {
          s = run(s, { type: 'tick', dtMs: 10000 })
          if (s.phase !== 'TAKEN' && s.shots < 3) s = run(s, { type: 'shot', index: s.shots })
          if (s.phase !== 'TAKEN') s = run(s, { type: 'signal', name: 'smile', value: true })
        }
        expect(s.phase).toBe('TAKEN')
        expect(s.shots).toBe(3)
        s = run(s, { type: 'tick', dtMs: extra })
        const out = reduce(s, { type: 'shot', index: 3 })
        const shutters = out.effects.filter((e) => e.kind === 'audio' && e.sound === 'shutter')
        expect(shutters.length).toBe(1)
        const shutter = shutters[0] as Extract<Effect, { kind: 'audio' }>
        const expected =
          intensity === 'gentle' ? Math.min(SHUTTER_VOLUME.gentle, GENTLE_VOLUME_CAP) : SHUTTER_VOLUME.full
        expect(shutter.volume).toBe(expected)
        volumes[intensity] = shutter.volume
        expect(out.effects.filter((e) => e.kind === 'stop-camera' && e.reason === 'shot-4').length).toBe(1)
      }),
      { numRuns: 100 },
    )
    expect(volumes.full!).toBeGreaterThan(volumes.gentle!)
  })
})

describe('director decay monotonicity', () => {
  // Feature: horror-director, Property 31: Decay is non-decreasing within a session
  // **Validates: Requirements 12.2, 17.11**
  it('Property 31: decay effects never decrease between enter and exit; exit resets with 0 and the next session starts afresh', () => {
    const arbInput: fc.Arbitrary<Input> = fc.oneof(
      { weight: 6, arbitrary: arbSessionInput as fc.Arbitrary<Input> },
      { weight: 1, arbitrary: fc.constant<Input>({ type: 'enter' }) },
      { weight: 1, arbitrary: fc.constant<Input>({ type: 'start' }) },
      { weight: 1, arbitrary: fc.constant<Input>({ type: 'exit' }) },
      {
        weight: 1,
        arbitrary: fc.constantFrom<Intensity>('gentle', 'full').map<Input>((intensity) => ({ type: 'setIntensity', intensity })),
      },
    )
    fc.assert(
      fc.property(fc.array(arbInput, { maxLength: 200 }), (inputs) => {
        let s: DirectorState = initialState
        let last = 0
        const step = (input: Input) => {
          if (s.phase === 'IDLE') last = 0 // a new session starts afresh
          const out = reduce(s, input)
          for (const e of out.effects) {
            if (e.kind !== 'decay') continue
            expect(e.value).toBeGreaterThanOrEqual(0)
            expect(e.value).toBeLessThanOrEqual(1)
            if (input.type === 'exit') {
              expect(e.value).toBe(0)
              last = 0
            } else {
              expect(e.value).toBeGreaterThanOrEqual(last)
              last = e.value
            }
          }
          s = out.state
        }
        for (const input of inputs) step(input)
        // Run a full session to the end, then exit and start another.
        step({ type: 'enter' })
        step({ type: 'start' })
        for (let i = 0; i < 12; i++) {
          step({ type: 'tick', dtMs: 10000 })
          step({ type: 'shot', index: s.shots })
          step({ type: 'signal', name: 'smile', value: true })
        }
        step({ type: 'exit' })
        expect(s.decay).toBe(0)
      }),
      { numRuns: 100 },
    )
  })
})
describe('director decay through DEVELOP and RECEIPT', () => {
  // Feature: horror-director, Property 32: Decay stays at 1.0 through DEVELOP and RECEIPT
  // **Validates: Requirements 11.8**
  it('Property 32: in DEVELOP and RECEIPT every decay effect is 1.0 and state.decay is 1.0', () => {
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    const arbInput = fc.oneof(
      fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 20000 }) }),
      fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 3 }) }),
      fc.record({
        type: fc.constant('signal' as const),
        name: fc.constantFrom('smile' as const),
        value: fc.boolean(),
      }),
    )
    fc.assert(
      fc.property(arbIntensity, fc.array(arbInput, { maxLength: 60 }), (intensity, inputs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        let reached = false
        const step = (input: Input) => {
          const out = reduce(s, input)
          if (out.state.phase === 'DEVELOP' || out.state.phase === 'RECEIPT') {
            reached = true
            expect(out.state.decay).toBe(1)
            for (const e of out.effects) if (e.kind === 'decay') expect(e.value).toBe(1)
          } else if (reached) {
            // Once DEVELOP is reached, only RECEIPT/later phases follow; decay effects stay 1.
            for (const e of out.effects) if (e.kind === 'decay') expect(e.value).toBe(1)
          }
          s = out.state
        }
        for (let i = 0; i < 12 && s.phase !== 'DEVELOP' && s.phase !== 'RECEIPT'; i++) {
          step({ type: 'tick', dtMs: 10000 })
          if (s.shots < 4) step({ type: 'shot', index: s.shots })
          step({ type: 'signal', name: 'smile', value: true })
        }
        for (const input of inputs) step(input)
        for (let i = 0; i < 6; i++) step({ type: 'tick', dtMs: 10000 })
        expect(reached).toBe(true)
      }),
      { numRuns: 100 },
    )
  })
})

describe('director no sound after RECEIPT', () => {
  // Feature: horror-director, Property 33: No sound after RECEIPT other than stop
  // **Validates: Requirements 11.7**
  it('Property 33: once phase is RECEIPT every audio effect has sound stop', () => {
    const arbIntensity = fc.constantFrom<Intensity>('gentle', 'full')
    const arbInput = fc.oneof(
      fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 0, max: 20000 }) }),
      fc.record({ type: fc.constant('shot' as const), index: fc.integer({ min: 0, max: 3 }) }),
      fc.record({ type: fc.constant('flash' as const) }),
      fc.record({
        type: fc.constant('signal' as const),
        name: fc.constantFrom('smile' as const, 'blink' as const, 'facePresent' as const),
        value: fc.boolean(),
      }),
    )
    fc.assert(
      fc.property(arbIntensity, fc.array(arbInput, { maxLength: 60 }), (intensity, inputs) => {
        let s = run(run(run(initialState, { type: 'enter' }), { type: 'setIntensity', intensity }), { type: 'start' })
        let reachedReceipt = false
        const step = (input: Input) => {
          const out = reduce(s, input)
          if (out.state.phase === 'RECEIPT') {
            reachedReceipt = true
            for (const e of out.effects) if (e.kind === 'audio') expect(e.sound).toBe('stop')
          }
          s = out.state
        }
        for (let i = 0; i < 12 && s.phase !== 'RECEIPT'; i++) {
          step({ type: 'tick', dtMs: 10000 })
          if (s.shots < 4) step({ type: 'shot', index: s.shots })
          step({ type: 'signal', name: 'smile', value: true })
        }
        for (const input of inputs) step(input)
        for (let i = 0; i < 6; i++) step({ type: 'tick', dtMs: 10000 })
        expect(reachedReceipt).toBe(true)
      }),
      { numRuns: 100 },
    )
  })
})
