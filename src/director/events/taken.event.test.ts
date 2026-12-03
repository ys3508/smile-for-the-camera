import { describe, expect, it } from 'vitest'
import { initialState, reduce } from '../machine'
import { EVENTS } from '../registry'
import type { DirectorState, Effect, EventContext, Input, Intensity } from '../types'
import { event as autoShot } from './auto-fourth-shot.event'
import { event as minusOne } from './countdown-minus-one.event'
import { event as blackout } from './peak-blackout.event'
import { event as dim } from './peak-dim.event'

const ctx = (intensity: Intensity): EventContext => ({
  intensity,
  beat: '1:13',
  trigger: 'enter',
  state: initialState,
})

/** Plays a session through the reducer until TAKEN is entered and returns that step's effects. */
function reachTaken(intensity: Intensity): { state: DirectorState; effects: Effect[] } {
  let state = initialState
  const feed = (input: Input) => {
    const out = reduce(state, input)
    state = out.state
    return out.effects
  }
  feed({ type: 'enter' })
  feed({ type: 'setIntensity', intensity })
  feed({ type: 'start' })
  let shot = 0
  for (let i = 0; i < 2000; i++) {
    const effects = feed({ type: 'tick', dtMs: 250 })
    if (state.phase === 'TAKEN') return { state, effects }
    if (shot < 3 && state.clockMs >= 14_000 + shot * 8000) feed({ type: 'shot', index: shot++ })
  }
  throw new Error('TAKEN not reached')
}

describe('TAKEN events', () => {
  it('are registered with the right metadata', () => {
    for (const e of [blackout, dim, minusOne, autoShot]) {
      expect(EVENTS).toContain(e)
      expect(e.phase).toBe('TAKEN')
      expect(e.describe).not.toMatch(/\n/)
    }
    expect(blackout).toMatchObject({ intensity: 'full', sudden: true })
    expect(dim).toMatchObject({ intensity: 'gentle', sudden: false })
    expect(minusOne).toMatchObject({ intensity: 'both', sudden: false })
    expect(autoShot).toMatchObject({ intensity: 'both', sudden: false })
    expect(EVENTS).toHaveLength(14)
  })

  it('peak-blackout fades to 0 in 200 ms then 1000 ms of silence, both sudden', () => {
    expect(blackout.run(ctx('full'))).toEqual([
      expect.objectContaining({ kind: 'ui', op: 'fade', level: 0, ms: 200, delayMs: 0, sudden: true }),
      expect.objectContaining({ kind: 'audio', sound: 'silence', durationMs: 1000, delayMs: 200, sudden: true }),
    ])
  })

  it('peak-dim dims to 0.5 over 200 ms with a low dim-hum and no silence', () => {
    const fx = dim.run(ctx('gentle'))
    expect(fx).toContainEqual(expect.objectContaining({ kind: 'ui', op: 'fade', level: 0.5, ms: 200 }))
    const hum = fx.find((e) => e.kind === 'audio')
    expect(hum).toMatchObject({ sound: 'dim-hum' })
    expect((hum as { volume: number }).volume).toBeLessThanOrEqual(0.3)
    expect(fx.some((e) => e.kind === 'audio' && e.sound === 'silence')).toBe(false)
    expect(fx.some((e) => e.sudden)).toBe(false)
  })

  it('auto-fourth-shot captures silently at 1200 ms in Full and 1000 ms in Gentle', () => {
    expect(autoShot.run(ctx('full'))).toEqual([
      expect.objectContaining({ kind: 'booth', op: 'capture', shot: 4, silent: true, delayMs: 1200 }),
    ])
    expect(autoShot.run(ctx('gentle'))).toEqual([expect.objectContaining({ delayMs: 1000 })])
  })

  it('countdown-minus-one shows -1 300 ms before the capture', () => {
    for (const intensity of ['gentle', 'full'] as const) {
      const [count] = minusOne.run(ctx(intensity))
      const [cap] = autoShot.run(ctx(intensity))
      expect(count).toMatchObject({ kind: 'ui', op: 'countdown', values: [-1] })
      expect(count!.delayMs).toBe(cap!.delayMs - 300)
    }
  })

  it('Full reaches TAKEN with blackout, silence and one capture, no dim', () => {
    const { state, effects } = reachTaken('full')
    expect(state.suddenRuns).toBe(1)
    expect(effects.filter((e) => e.source === 'peak-blackout')).toHaveLength(2)
    expect(effects.filter((e) => e.source === 'peak-dim')).toHaveLength(0)
    expect(effects.filter((e) => e.kind === 'ui' && e.op === 'fade')).toHaveLength(1)
    const captures = effects.filter((e) => e.kind === 'booth' && e.op === 'capture')
    expect(captures).toHaveLength(1)
    expect(captures[0]).toMatchObject({ source: 'auto-fourth-shot', delayMs: 1200 })
    expect(effects.some((e) => e.kind === 'ui' && e.op === 'countdown' && e.values[0] === -1)).toBe(true)
  })

  it('Gentle reaches TAKEN with the dim, no blackout or silence, and one capture', () => {
    const { state, effects } = reachTaken('gentle')
    expect(state.suddenRuns).toBe(0)
    expect(effects.filter((e) => e.source === 'peak-blackout')).toHaveLength(0)
    expect(effects.some((e) => e.kind === 'audio' && e.sound === 'silence')).toBe(false)
    expect(effects.some((e) => e.sudden)).toBe(false)
    expect(effects.filter((e) => e.kind === 'ui' && e.op === 'fade')).toEqual([
      expect.objectContaining({ level: 0.5, ms: 200, source: 'peak-dim' }),
    ])
    const captures = effects.filter((e) => e.kind === 'booth' && e.op === 'capture')
    expect(captures).toHaveLength(1)
    expect(captures[0]).toMatchObject({ source: 'auto-fourth-shot', delayMs: 1000 })
  })

  it('shifts the fade and its chained effects when a flash happened less than 1000 ms before', () => {
    const { state } = reachTaken('full')
    // Rebuild the entry step with a recent flash.
    const prev: DirectorState = {
      ...state,
      phase: 'BREACH',
      beat: state.beat - 1,
      clockMs: 73_000,
      shots: 3,
      suddenRuns: 0,
      lastLuminanceMs: 73_000 - 300,
      blob: { step: 12, nextAtMs: null },
    }
    const out = reduce(prev, { type: 'tick', dtMs: 0 })
    const fade = out.effects.find((e) => e.kind === 'ui' && e.op === 'fade')!
    const silence = out.effects.find((e) => e.kind === 'audio' && e.sound === 'silence')!
    const capture = out.effects.find((e) => e.kind === 'booth' && e.op === 'capture')!
    const minus = out.effects.find((e) => e.kind === 'ui' && e.op === 'countdown' && e.values[0] === -1)!
    expect(fade.delayMs).toBe(700)
    expect(silence.delayMs).toBe(900)
    expect(capture.delayMs).toBe(1900)
    expect(minus.delayMs).toBe(1600)
    expect(out.effects.find((e) => e.kind === 'decay' && e.value === 0.9)!.delayMs).toBe(0)
  })
})
