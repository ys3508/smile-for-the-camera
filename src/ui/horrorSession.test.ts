import { describe, expect, it } from 'vitest'
import { createHorrorSession, HORROR_ASSETS, HORROR_ENTITIES, HORROR_TIMING } from './horrorSession.ts'

describe('single Other Side session plan', () => {
  it('is reproducible for an injected seed and keeps one primary entity', () => {
    const first = createHorrorSession(20261204)
    expect(createHorrorSession(20261204)).toEqual(first)
    expect(HORROR_ENTITIES).toContain(first?.entity)
    expect(first?.scareShot).toBeGreaterThanOrEqual(0)
    expect(first?.scareShot).toBeLessThanOrEqual(2)
    expect(first?.scareCountdown).toBeGreaterThanOrEqual(1)
    expect(first?.scareCountdown).toBeLessThanOrEqual(3)
    expect(first?.tone).toBe(HORROR_ASSETS[first!.entity].tone)
    expect(HORROR_ASSETS[first!.entity].sides).toContain(first?.side)
  })

  it('selects across the approved inventory between sessions', () => {
    const selected = new Set(Array.from({ length: 100 }, (_, seed) => createHorrorSession(seed)?.entity))
    expect(selected).toEqual(new Set(HORROR_ENTITIES))
  })

  it('varies the countdown beat as well as the shot between seeded sessions', () => {
    const beats = new Set(Array.from({ length: 100 }, (_, seed) => createHorrorSession(seed)?.scareCountdown))
    expect(beats).toEqual(new Set([1, 2, 3]))
  })

  it('returns no geometric fallback when no approved entity is available', () => {
    expect(createHorrorSession(1, 'gentle', [])).toBeNull()
  })

  it('keeps both bounded intensity configurations and the 700ms reaction capture', () => {
    expect(HORROR_TIMING.gentle.entranceMs).toBeGreaterThanOrEqual(80)
    expect(HORROR_TIMING.gentle.exitMs).toBeLessThanOrEqual(180)
    expect(HORROR_TIMING.full.entranceMs).toBeGreaterThanOrEqual(80)
    expect(HORROR_TIMING.full.exitMs).toBeLessThanOrEqual(180)
    expect(HORROR_TIMING.gentle.reactionCaptureMs).toBe(700)
    expect(HORROR_TIMING.full.reactionCaptureMs).toBe(700)
    expect(createHorrorSession(9, 'full')?.intensity).toBe('full')
  })
})
