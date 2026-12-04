import { describe, expect, it } from 'vitest'
import { createHorrorSession, HORROR_ENTITIES, HORROR_TIMING } from './horrorSession.ts'

describe('single Other Side session plan', () => {
  it('is reproducible for an injected seed and keeps one primary entity', () => {
    const first = createHorrorSession(20261204)
    expect(createHorrorSession(20261204)).toEqual(first)
    expect(HORROR_ENTITIES).toContain(first?.entity)
    expect(first?.scareShot).toBeGreaterThanOrEqual(0)
    expect(first?.scareShot).toBeLessThanOrEqual(2)
  })

  it('selects across the approved inventory between sessions', () => {
    const selected = new Set(Array.from({ length: 100 }, (_, seed) => createHorrorSession(seed)?.entity))
    expect(selected).toEqual(new Set(HORROR_ENTITIES))
  })

  it('returns no geometric fallback when no approved entity is available', () => {
    expect(createHorrorSession(1, [])).toBeNull()
  })

  it('uses the one approved timing configuration', () => {
    expect(HORROR_TIMING).toEqual({
      firstEncounterMs: 820,
      fakeCompleteMs: 1000,
      reactionCaptureMs: 700,
      soundVolume: 0.24,
    })
  })
})
