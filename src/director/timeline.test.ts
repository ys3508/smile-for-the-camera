import { describe, expect, it } from 'vitest'
import * as timeline from './timeline'
import { BEATS, CONSENT_LINES } from './timeline'

const EVENT_IDS = [
  'countdown-holds-zero',
  'faces-two-flicker',
  'mirror-delay',
  'kaomoji-mood',
  'thumbnail-reveal',
  'prompt-dont-move',
  'the-escape',
  'stickers-watch',
  'mirror-freeze',
  'all-done-lie',
  'peak-blackout',
  'peak-dim',
  'countdown-minus-one',
  'auto-fourth-shot',
]

describe('timeline', () => {
  it('has the exact times, phases and decay values', () => {
    expect(BEATS.map((b) => [b.id, b.atMs, b.phase, b.decay])).toEqual([
      ['0:00', 0, 'CONSENT', 0],
      ['0:08', 8000, 'SWEET', 0],
      ['0:14', 14000, 'SWEET', 0],
      ['0:22', 22000, 'SWEET', 0.05],
      ['0:30', 30000, 'UNEASE', 0.2],
      ['0:38', 38000, 'UNEASE', 0.35],
      ['0:44', 44000, 'UNEASE', 0.45],
      ['0:54', 54000, 'BREACH', 0.6],
      ['1:06', 66000, 'BREACH', 0.75],
      ['1:13', 73000, 'TAKEN', 0.9],
      ['1:19', 79000, 'DEVELOP', 1.0],
      ['1:31', 91000, 'RECEIPT', 1.0],
    ])
  })

  it('gates the 1:13 beat on the blob and three shots', () => {
    const b = BEATS.find((x) => x.id === '1:13')!
    expect(b.needsBlobArrival).toBe(true)
    expect(b.entryShots).toBe(3)
    expect(BEATS.filter((x) => x.needsBlobArrival)).toHaveLength(1)
  })

  it('exports no function values', () => {
    const fns = Object.entries(timeline).filter(([, v]) => typeof v === 'function')
    expect(fns).toEqual([])
  })

  it('lists only known event ids', () => {
    for (const beat of BEATS) for (const id of beat.events) expect(EVENT_IDS).toContain(id)
    expect(EVENT_IDS).toHaveLength(14)
  })

  it('has six consent lines', () => {
    expect(CONSENT_LINES).toHaveLength(6)
  })
})
