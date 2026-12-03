import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { EVENTS } from './registry'
import { arbEventContext } from './testkit'

describe('registry properties', () => {
  // Feature: horror-director, Property 21: Registry events have unique, non-empty, single-line describe
  // **Validates: Requirements 8.3, 8.5, 17.13**
  it('Property 21: ids unique, describe non-empty and single-line', () => {
    fc.assert(
      fc.property(
        fc.subarray([...EVENTS], { minLength: 1 }),
        fc.nat({ max: EVENTS.length - 1 }),
        (subset, idx) => {
          const ids = subset.map((e) => e.id)
          if (new Set(ids).size !== ids.length) return false
          const all = [...subset, EVENTS[idx]]
          return all.every(
            (e) =>
              typeof e.describe === 'string' &&
              e.describe.trim().length > 0 &&
              !/[\r\n\u2028\u2029]/.test(e.describe),
          )
        },
      ),
      { numRuns: 100 },
    )
  })

  // Feature: horror-director, Property 22: Only peak-blackout is marked sudden
  // **Validates: Requirements 8.6**
  it('Property 22: only peak-blackout is sudden and emits sudden effects', () => {
    fc.assert(
      fc.property(
        fc
          .constantFrom(...EVENTS)
          .chain((event) => arbEventContext(event).map((ctx) => ({ event, ctx }))),
        ({ event, ctx }) => {
          const isBlackout = event.id === 'peak-blackout'
          if (event.sudden !== isBlackout) return false
          const effects = event.run(ctx)
          const flagged = effects.map((e) => e.sudden === true)
          return isBlackout
            ? effects.length > 0 && flagged.every(Boolean)
            : flagged.every((f) => !f)
        },
      ),
      { numRuns: 100 },
    )
  })
  // Feature: horror-director, Property 20: Each Horror_Event's run is pure and JSON-safe
  // **Validates: Requirements 8.8**
  it("Property 20: each Horror_Event's run is pure and JSON-safe", () => {
    const hasFunction = (v: unknown): boolean =>
      typeof v === 'function' ||
      (v !== null && typeof v === 'object' && Object.values(v).some(hasFunction))
    fc.assert(
      fc.property(
        fc
          .constantFrom(...EVENTS)
          .chain((event) => arbEventContext(event).map((ctx) => ({ event, ctx }))),
        ({ event, ctx }) => {
          const before = structuredClone(ctx)
          const a = event.run(ctx)
          const b = event.run(ctx)
          expect(a).toEqual(b)
          expect(ctx).toEqual(before)
          expect(hasFunction(a)).toBe(false)
          expect(JSON.parse(JSON.stringify(a))).toEqual(a)
        },
      ),
      { numRuns: 100 },
    )
  })

  // Feature: horror-director, Property 29: No event other than auto-fourth-shot ever captures
  // **Validates: Requirements 10.12**
  it('Property 29: only auto-fourth-shot produces capture effects (shot 4, silent)', () => {
    fc.assert(
      fc.property(
        fc
          .constantFrom(...EVENTS)
          .chain((event) => arbEventContext(event).map((ctx) => ({ event, ctx }))),
        ({ event, ctx }) => {
          const captures = event
            .run(ctx)
            .filter((e) => e.kind === 'booth' && e.op === 'capture')
          if (event.id !== 'auto-fourth-shot') return captures.length === 0
          return captures.every(
            (e) => e.kind === 'booth' && e.op === 'capture' && e.shot === 4 && e.silent === true,
          )
        },
      ),
      { numRuns: 100 },
    )
  })
})
