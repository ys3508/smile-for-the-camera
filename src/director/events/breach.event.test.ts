import { describe, expect, it } from 'vitest'
import { initialState, reduce } from '../machine'
import { EVENTS } from '../registry'
import { BEATS, BLOB_STEPS, BLOB_STEP_MS } from '../timeline'
import type { DirectorState, Effect, EventContext, Input, Intensity } from '../types'
import { event as allDone } from './all-done-lie.event'
import { event as freeze } from './mirror-freeze.event'
import { event as stickers } from './stickers-watch.event'
import { event as escape } from './the-escape.event'
const ctx = (
  beat: EventContext['beat'],
  trigger: EventContext['trigger'] = 'enter',
  step = 0,
  intensity: Intensity = 'gentle',
): EventContext => ({ intensity, beat, trigger, state: { ...initialState, blob: { step, nextAtMs: null } } })
describe('BREACH events', () => {
  it('have metadata and are registered', () => {
    for (const e of [escape, stickers, allDone, freeze]) {
      expect(EVENTS).toContain(e)
      expect(e.intensity).toBe('both')
      expect(e.sudden).toBe(false)
      expect(e.describe).not.toMatch(/\n/)
      expect(e.run(ctx('0:54'))).toEqual(e.run(ctx('0:54', 'enter', 0, 'full')))
    }
    expect(freeze.phase).toEqual(['BREACH', 'TAKEN'])
  })
  it('the-escape enter cleans thumbnail 3, sets no print and takes blob step 1 with a knock', () => {
    const fx = escape.run(ctx('0:54'))
    expect(fx).toContainEqual(
      expect.objectContaining({ kind: 'booth', op: 'setThumbnail', index: 2, image: { clean: true } }),
    )
    expect(fx.some((e) => e.kind === 'booth' && e.op === 'setPrint')).toBe(false)
    expect(fx).toContainEqual(expect.objectContaining({ kind: 'ui', op: 'blob', step: 1, of: BLOB_STEPS }))
    expect(fx).toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'knock' }))
  })
  it('the-escape step advances the blob with a knock and no booth effect', () => {
    const fx = escape.run(ctx('0:54', 'step', 4))
    expect(fx.some((e) => e.kind === 'booth')).toBe(false)
    expect(fx).toContainEqual(expect.objectContaining({ op: 'blob', step: 5 }))
    expect(fx).toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'knock' }))
  })
  it('stickers-watch turns the eyes toward the blob', () => {
    expect(stickers.run(ctx('0:54'))).toEqual([expect.objectContaining({ op: 'eyes', target: 'blob' })])
  })
  it('all-done-lie shows the fiction text, progress and the detuned jingle', () => {
    const fx = allDone.run(ctx('1:06'))
    expect(fx).toContainEqual(
      expect.objectContaining({ op: 'prompt', text: 'All done! Printing your strip...', fiction: true }),
    )
    const progress = fx.flatMap((e) => (e.kind === 'ui' && e.op === 'progress' ? [e.value] : []))
    expect(progress.length).toBeGreaterThan(1)
    expect(progress).toEqual([...progress].sort((a, b) => a - b))
    expect(fx).toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'jingle-detuned' }))
    expect(fx.some((e) => e.kind === 'booth')).toBe(false)
  })
  it('mirror-freeze freezes at 1:06 and unfreezes at 1:13', () => {
    expect(freeze.run(ctx('1:06'))).toEqual([expect.objectContaining({ op: 'freezeMirror' })])
    expect(freeze.run(ctx('1:13'))).toEqual([expect.objectContaining({ op: 'unfreezeMirror' })])
  })
})
function breachState(intensity: Intensity): DirectorState {
  const index = BEATS.findIndex((b) => b.id === '0:44')
  return {
    ...initialState,
    phase: 'UNEASE',
    mode: 'other',
    intensity,
    beat: index,
    clockMs: 44_000,
    shots: 3,
    decay: 0.45,
  }
}
describe('blob stepping in the reducer', () => {
  it('entering 0:54 shows step 1 and schedules the next step', () => {
    for (const intensity of ['gentle', 'full'] as const) {
      const out = reduce(breachState(intensity), { type: 'tick', dtMs: 10_000 })
      expect(out.state.phase).toBe('BREACH')
      expect(out.state.blob).toEqual({ step: 1, nextAtMs: 54_000 + BLOB_STEP_MS[intensity] })
      expect(out.effects).toContainEqual(expect.objectContaining({ op: 'blob', step: 1 }))
    }
  })
  it('steps on tick at the intensity interval, Full faster than Gentle', () => {
    expect(BLOB_STEP_MS.full).toBeLessThan(BLOB_STEP_MS.gentle)
    for (const intensity of ['gentle', 'full'] as const) {
      const at = reduce(breachState(intensity), { type: 'tick', dtMs: 10_000 }).state
      const early = reduce(at, { type: 'tick', dtMs: BLOB_STEP_MS[intensity] - 1 })
      expect(early.state.blob.step).toBe(1)
      const due = reduce(early.state, { type: 'tick', dtMs: 1 })
      expect(due.state.blob.step).toBe(2)
      expect(due.effects).toContainEqual(expect.objectContaining({ op: 'blob', step: 2 }))
      expect(due.effects).toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'knock' }))
    }
  })
  it('a blink brings the next step forward and resets the interval', () => {
    const at = reduce(breachState('gentle'), { type: 'tick', dtMs: 10_000 }).state
    const out = reduce(at, { type: 'signal', name: 'blink', value: true })
    expect(out.state.blob.step).toBe(2)
    expect(out.state.blob.nextAtMs).toBe(at.clockMs + BLOB_STEP_MS.gentle)
    expect(out.effects).toContainEqual(expect.objectContaining({ op: 'blob', step: 2 }))
    expect(reduce(at, { type: 'signal', name: 'blink', value: false }).state.blob.step).toBe(1)
  })
  it('a blink outside BREACH is ignored', () => {
    const s = breachState('gentle')
    const out = reduce(s, { type: 'signal', name: 'blink', value: true })
    expect(out.state.blob).toEqual(s.blob)
    expect(out.effects).toEqual([])
  })
  it('arrival at BLOB_STEPS opens the 1:13 gate and the session reaches TAKEN', () => {
    for (const intensity of ['gentle', 'full'] as const) {
      let state = breachState(intensity)
      const effects: Effect[] = []
      const inputs: Input[] = Array.from({ length: 400 }, () => ({ type: 'tick', dtMs: 250 }))
      for (const input of inputs) {
        const out = reduce(state, input)
        state = out.state
        effects.push(...out.effects)
        if (state.phase === 'TAKEN') break
      }
      expect(state.phase).toBe('TAKEN')
      expect(state.blob.step).toBe(BLOB_STEPS)
      expect(state.blob.nextAtMs).toBeNull()
      const steps = effects.flatMap((e) => (e.kind === 'ui' && e.op === 'blob' ? [e.step] : []))
      expect(steps).toEqual(Array.from({ length: BLOB_STEPS }, (_, i) => i + 1))
      expect(effects).toContainEqual(expect.objectContaining({ op: 'freezeMirror' }))
      expect(effects).toContainEqual(expect.objectContaining({ op: 'unfreezeMirror' }))
      expect(effects).toContainEqual(expect.objectContaining({ op: 'prompt', fiction: true }))
      expect(effects.some((e) => e.kind === 'booth' && e.op === 'setPrint' && e.index === 2)).toBe(false)
    }
  })
  it('a full session from enter reaches TAKEN through the reducer', () => {
    let state = initialState
    const feed = (input: Input) => (state = reduce(state, input).state)
    feed({ type: 'enter' })
    feed({ type: 'start' })
    let shot = 0
    for (let i = 0; i < 1200 && state.phase !== 'TAKEN'; i++) {
      feed({ type: 'tick', dtMs: 250 })
      if (shot < 3 && state.clockMs >= 14_000 + shot * 8000) feed({ type: 'shot', index: shot++ })
    }
    expect(state.phase).toBe('TAKEN')
  })
})
