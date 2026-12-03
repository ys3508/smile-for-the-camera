import { describe, expect, it } from 'vitest'
import { initialState } from '../machine'
import { EVENTS } from '../registry'
import type { EventContext, HorrorEvent } from '../types'
import { event as countdown } from './countdown-holds-zero.event'
import { event as flicker } from './faces-two-flicker.event'
import { event as kaomoji } from './kaomoji-mood.event'
import { event as mirror } from './mirror-delay.event'
import { event as prompt } from './prompt-dont-move.event'
import { event as thumbs } from './thumbnail-reveal.event'

const ctx = (beat: EventContext['beat'], intensity: EventContext['intensity'] = 'gentle'): EventContext => ({
  intensity,
  beat,
  trigger: 'enter',
  state: initialState,
})

describe('UNEASE events', () => {
  const all: HorrorEvent[] = [countdown, flicker, mirror, kaomoji, thumbs, prompt]

  it('have metadata, are registered and are deterministic', () => {
    for (const e of all) {
      expect(EVENTS).toContain(e)
      expect(e.intensity).toBe('both')
      expect(e.sudden).toBe(false)
      expect(e.describe.length).toBeGreaterThan(0)
      expect(e.describe).not.toMatch(/\n/)
      expect(e.run(ctx('0:30'))).toEqual(e.run(ctx('0:30', 'full')))
    }
    expect(kaomoji.phase).toEqual(['UNEASE', 'BREACH'])
    expect(countdown.phase).toBe('UNEASE')
  })

  it('countdown shows 3,2,1,0 and holds zero longer', () => {
    const [fx] = countdown.run(ctx('0:30'))
    expect(fx).toMatchObject({ kind: 'ui', op: 'countdown', values: [3, 2, 1, 0], stepMs: 1000 })
    expect((fx as { holdLastMs: number }).holdLastMs).toBeGreaterThan(1000)
  })

  it('flickers faces: 2 for 400 ms then faces: 1', () => {
    const [a, b] = flicker.run(ctx('0:30'))
    expect(a).toMatchObject({ op: 'chip', text: 'faces: 2' })
    expect(b).toMatchObject({ op: 'chip', text: 'faces: 1' })
    expect(b!.delayMs - a!.delayMs).toBe(400)
  })

  it('ramps mirror delay 0 to 350 and plays a drone', () => {
    const fx = mirror.run(ctx('0:38'))
    const ms = fx.flatMap((e) => (e.kind === 'compositor' && e.op === 'setMirrorDelay' ? [e.ms] : []))
    expect(ms[0]).toBe(0)
    expect(ms.at(-1)).toBe(350)
    expect(ms).toEqual([...ms].sort((x, y) => x - y))
    expect(fx).toContainEqual(expect.objectContaining({ kind: 'audio', sound: 'drone' }))
  })

  it('sets the kaomoji per beat', () => {
    expect(kaomoji.run(ctx('0:38'))).toEqual([expect.objectContaining({ op: 'kaomoji', text: '(o_o)' })])
    expect(kaomoji.run(ctx('0:54'))).toEqual([expect.objectContaining({ op: 'kaomoji', text: '( . . )' })])
  })

  it('reveals shades 1,2,3 on thumbnails and prints with ticks', () => {
    const fx = thumbs.run(ctx('0:44'))
    for (const op of ['setThumbnail', 'setPrint'] as const) {
      const shades = fx.flatMap((e) =>
        e.kind === 'booth' && e.op === op ? [[e.index, 'shade' in e.image ? e.image.shade : 0]] : [],
      )
      expect(shades).toEqual([[0, 1], [1, 2], [2, 3]])
    }
    expect(fx.filter((e) => e.kind === 'audio' && e.sound === 'tick')).toHaveLength(3)
  })

  it("sets the prompt to don't move.", () => {
    expect(prompt.run(ctx('0:44'))).toEqual([expect.objectContaining({ op: 'prompt', text: "don't move." })])
  })
})
