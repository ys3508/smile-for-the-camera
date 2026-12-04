import { describe, expect, it } from 'vitest'
import { finalize, initialState, reduce } from './machine'
import { BEATS, BLOB_STEPS, CONSENT_LINES, SHUTTER_VOLUME } from './timeline'
import type { DirectorState, Effect, Input, Intensity } from './types'

function run(inputs: Input[], from: DirectorState = initialState) {
  let state = from
  const all: Effect[] = []
  for (const input of inputs) {
    const out = reduce(state, input)
    state = out.state
    all.push(...out.effects)
  }
  return { state, effects: all }
}

function stateAt(id: string, intensity: Intensity = 'gentle'): DirectorState {
  const index = BEATS.findIndex((b) => b.id === id)
  const beat = BEATS[index]!
  return {
    ...initialState,
    phase: beat.phase,
    mode: beat.phase === 'IDLE' ? 'sweet' : 'other',
    intensity,
    beat: index,
    clockMs: beat.atMs,
    shots: beat.entryShots,
    decay: beat.decay,
    blob: { step: beat.needsBlobArrival ? BLOB_STEPS : 0, nextAtMs: null },
  }
}

describe('Director core reducer', () => {
  it('enter moves IDLE to CONSENT with the consent card', () => {
    const { state, effects } = reduce(initialState, { type: 'enter' })
    expect(state.phase).toBe('CONSENT')
    expect(state.mode).toBe('other')
    expect(effects).toContainEqual(
      expect.objectContaining({ kind: 'ui', op: 'consent', intensity: 'gentle', lines: CONSENT_LINES }),
    )
  })

  it('holds CONSENT until start or exit', () => {
    const consent = reduce(initialState, { type: 'enter' }).state
    const held: Input[] = [
      { type: 'tick', dtMs: 60_000 },
      { type: 'shot', index: 0 },
      { type: 'signal', name: 'smile', value: true },
      { type: 'enter' },
    ]
    for (const input of held) {
      const out = reduce(consent, input)
      expect(out.state).toBe(consent)
      expect(out.effects).toEqual([])
    }
  })

  it('stores intensity in CONSENT and ignores it afterwards', () => {
    const consent = reduce(initialState, { type: 'enter' }).state
    const full = reduce(consent, { type: 'setIntensity', intensity: 'full' }).state
    expect(full.intensity).toBe('full')
    const playing = reduce(full, { type: 'start' }).state
    const out = reduce(playing, { type: 'setIntensity', intensity: 'gentle' })
    expect(out.state).toBe(playing)
    expect(out.state.intensity).toBe('full')
  })

  it('start jumps to the 0:08 beat with prompt, kaomoji and decay 0', () => {
    const { state, effects } = run([{ type: 'enter' }, { type: 'start' }])
    expect(state.phase).toBe('SWEET')
    expect(state.clockMs).toBe(8000)
    expect(BEATS[state.beat]!.id).toBe('0:08')
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'ui', op: 'prompt', text: 'Smile for the camera' }))
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'ui', op: 'kaomoji', text: '(>ᴗ<)' }))
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'decay', value: 0 }))
  })

  it('invalid inputs return the same state object and no effects', () => {
    const invalid: Array<[DirectorState, Input]> = [
      [initialState, { type: 'start' }],
      [initialState, { type: 'tick', dtMs: 10 }],
      [initialState, { type: 'shot', index: 0 }],
      [initialState, { type: 'flash' }],
      [initialState, { type: 'setIntensity', intensity: 'full' }],
      [stateAt('0:08'), { type: 'enter' }],
      [stateAt('0:08'), { type: 'shot', index: 2 }],
      [stateAt('0:08'), { type: 'shot', index: 3 }],
      [stateAt('0:08'), { type: 'tick', dtMs: -1 }],
    ]
    for (const [state, input] of invalid) {
      const out = reduce(state, input)
      expect(out.state).toBe(state)
      expect(out.effects).toEqual([])
    }
  })

  it('exit from every phase returns to IDLE with its four effects', () => {
    const ids = ['0:00', '0:08', '0:30', '0:54', '1:13', '1:19', '1:31']
    const states = [initialState, ...ids.map((id) => stateAt(id)), ...ids.map((id) => stateAt(id, 'full'))]
    for (const state of states) {
      const out = reduce(state, { type: 'exit' })
      expect(out.state.phase).toBe('IDLE')
      expect(out.state.decay).toBe(0)
      const kinds = out.effects.map((e) => e.kind)
      expect(kinds).toContain('stop-camera')
      expect(out.effects).toContainEqual(expect.objectContaining({ kind: 'decay', value: 0 }))
      expect(out.effects).toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'stop' }))
      expect(out.effects).toContainEqual(expect.objectContaining({ kind: 'ui', op: 'navigate', to: 'sweet' }))
    }
  })

  it('shot 2 emits the chip, the flat note and decay 0.05', () => {
    const { effects } = reduce({ ...stateAt('0:22'), shots: 1 }, { type: 'shot', index: 1 })
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'ui', op: 'chip', text: 'faces: 1' }))
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'jingle-flat' }))
    expect(effects).toContainEqual(expect.objectContaining({ kind: 'decay', value: 0.05 }))
  })

  it('a shot enters the next shot beat early and moves the clock to its target time', () => {
    let s = stateAt('0:14')
    s = { ...s, clockMs: 15_000 }
    const out = reduce(s, { type: 'shot', index: 0 })
    expect(BEATS[out.state.beat]!.id).toBe('0:22')
    expect(out.state.clockMs).toBe(22_000)
    const out2 = reduce({ ...out.state, shots: 1 }, { type: 'shot', index: 1 })
    expect(out2.state.phase).toBe('UNEASE')
    expect(out2.effects).toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'stop' }))
    expect(out2.effects).not.toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'room-tone' }))
    expect(out2.effects).toContainEqual(expect.objectContaining({ kind: 'decay', value: 0.2 }))
  })

  it('enters beats one at a time without skipping', () => {
    const { state } = reduce(stateAt('0:08'), { type: 'tick', dtMs: 100_000 })
    // 0:22 needs one shot, so the loop stops at 0:14.
    expect(BEATS[state.beat]!.id).toBe('0:14')
  })

  it('holds the 1:13 beat until the blob has arrived', () => {
    const waiting: DirectorState = { ...stateAt('1:06'), blob: { step: 3, nextAtMs: null } }
    const out = reduce(waiting, { type: 'tick', dtMs: 20_000 })
    expect(out.state.phase).toBe('BREACH')
    const arrived = reduce({ ...waiting, blob: { step: BLOB_STEPS, nextAtMs: null } }, { type: 'tick', dtMs: 20_000 })
    expect(arrived.state.phase).toBe('TAKEN')
  })

  it('shot 4 plays the shutter at the intensity volume and stops the camera in one step', () => {
    for (const intensity of ['gentle', 'full'] as const) {
      const out = reduce(stateAt('1:13', intensity), { type: 'shot', index: 3 })
      expect(out.effects[0]).toMatchObject({ kind: 'audio', sound: 'shutter' })
      const volume = (out.effects[0] as { volume: number }).volume
      expect(volume).toBe(Math.min(SHUTTER_VOLUME[intensity], intensity === 'gentle' ? 0.2 : 1))
      expect(out.effects).toContainEqual(expect.objectContaining({ kind: 'stop-camera', reason: 'shot-4' }))
    }
  })

  it('DEVELOP emits the develop frame spec, then RECEIPT the receipt lines', () => {
    const afterShot = reduce(stateAt('1:13'), { type: 'shot', index: 3 }).state
    const develop = reduce(afterShot, { type: 'tick', dtMs: 6000 })
    expect(develop.state.phase).toBe('DEVELOP')
    expect(develop.effects).toContainEqual(expect.objectContaining({ kind: 'decay', value: 1 }))
    expect(develop.effects).not.toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'printer-hum' }))
    expect(develop.effects).toContainEqual(
      expect.objectContaining({
        kind: 'compositor',
        op: 'develop',
        frames: [{ shade: 1 }, { shade: 2 }, { shade: 3, pose: 'own' }, { shade: null }],
      }),
    )
    const receipt = reduce(develop.state, { type: 'tick', dtMs: 12_000 })
    expect(receipt.state.phase).toBe('RECEIPT')
    expect(receipt.effects).toContainEqual(
      expect.objectContaining({
        kind: 'compositor',
        op: 'receipt',
        lines: ['Booth No. 4', 'PARTICIPANTS: 2', 'PHOTOS TAKEN: 5', 'see you again'],
      }),
    )
    expect(receipt.effects).toContainEqual(expect.objectContaining({ kind: 'ui', op: 'receipt-buttons' }))
    expect(receipt.effects).toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'stop' }))
    expect(receipt.effects).toContainEqual(expect.objectContaining({ kind: 'decay', value: 1 }))
  })
})

describe('finalize', () => {
  const fx = (e: object): Effect => ({ delayMs: 0, source: 't', ...e }) as Effect

  it('Gentle drops sudden effects and caps audio volume', () => {
    const state = stateAt('1:13', 'gentle')
    const out = finalize(state, state, [
      fx({ kind: 'ui', op: 'fade', level: 0, ms: 200, holdUntil: 'shot', sudden: true }),
      fx({ kind: 'audio', sound: 'knock', volume: 0.9 }),
    ])
    expect(out.effects).toHaveLength(1)
    expect((out.effects[0] as { volume: number }).volume).toBe(0.2)
  })

  it('Full keeps sudden effects', () => {
    const state = stateAt('1:13', 'full')
    const out = finalize(state, state, [fx({ kind: 'audio', sound: 'silence', volume: 0, sudden: true })])
    expect(out.effects).toHaveLength(1)
  })

  it('raises decay below the floor and enforces the fade minimum', () => {
    const state = { ...stateAt('0:54'), lastLuminanceMs: null }
    const out = finalize(state, state, [
      fx({ kind: 'decay', value: 0.1 }),
      fx({ kind: 'ui', op: 'fade', level: 0, ms: 50, holdUntil: 'shot' }),
    ])
    expect((out.effects[0] as { value: number }).value).toBe(0.6)
    expect((out.effects[1] as { ms: number }).ms).toBe(200)
  })

  it('shifts luminance effects and their chained effects to keep 1000 ms spacing', () => {
    const state = { ...stateAt('1:13'), lastLuminanceMs: 73_000 - 300 }
    const out = finalize(state, state, [
      fx({ kind: 'ui', op: 'fade', level: 0.5, ms: 200, holdUntil: 'shot' }),
      fx({ kind: 'booth', op: 'capture', shot: 4, silent: true, delayMs: 1000 }),
    ])
    expect(out.effects[0]!.delayMs).toBe(700)
    expect(out.effects[1]!.delayMs).toBe(1700)
    const fade = 73_000 + 700
    expect(out.state.lastLuminanceMs).toBe(fade + 1000)
  })
})
