import { describe, expect, it } from 'vitest'
import { EVENTS, byId } from './registry'

const IDS = [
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

describe('registry', () => {
  it('has exactly 14 events', () => {
    expect(EVENTS).toHaveLength(14)
  })

  it('lists the expected ids in design table order', () => {
    expect(EVENTS.map((e) => e.id)).toEqual(IDS)
  })

  it('marks only peak-blackout as sudden', () => {
    expect(EVENTS.filter((e) => e.sudden).map((e) => e.id)).toEqual(['peak-blackout'])
  })

  it('gives peak-dim gentle and auto-fourth-shot both intensity', () => {
    expect(byId('peak-dim')?.intensity).toBe('gentle')
    expect(byId('auto-fourth-shot')?.intensity).toBe('both')
  })

  it('byId returns undefined for unknown ids', () => {
    expect(byId('nope')).toBeUndefined()
  })
})
