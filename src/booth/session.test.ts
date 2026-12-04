import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { initialState, reduce } from './session.ts'
import type { Action } from './session.ts'
import { FRAME_IDS } from './types.ts'
import type { BoothState, Img } from './types.ts'

const bmp = (n: number) => ({ id: n }) as unknown as ImageBitmap
const img = (n: number) => ({ img: n }) as unknown as Img

const actionArb: fc.Arbitrary<Action> = fc.oneof(
  fc.constant<Action>({ type: 'starting' }),
  fc.constant<Action>({ type: 'ready' }),
  fc.constant<Action>({ type: 'capturing' }),
  fc.constant<Action>({ type: 'end' }),
  fc.constantFrom<Action>(
    { type: 'error', kind: 'denied' },
    { type: 'error', kind: 'no-device' },
    { type: 'error', kind: 'failed' },
  ),
  fc.constantFrom(...FRAME_IDS).map<Action>((frame) => ({ type: 'set-frame', frame })),
  fc.constantFrom<3 | 2 | 1 | null>(3, 2, 1, null).map<Action>((value) => ({ type: 'countdown', value })),
  fc.nat(1000).map<Action>((n) => ({ type: 'shot', bitmap: bmp(n) })),
)

function run(state: BoothState, actions: Action[]): BoothState {
  return actions.reduce((s, a) => reduce(s, a), state)
}

describe('session reducer', () => {
  it('never holds more than four shots and keeps captured images in order', () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 60 }), (actions) => {
        let s = initialState
        const seen: ImageBitmap[] = []
        for (const a of actions) {
          const before = s.shots.length
          s = reduce(s, a)
          expect(s.shots.length).toBeLessThanOrEqual(4)
          expect(s.shots.length).toBeGreaterThanOrEqual(before)
          if (a.type === 'shot' && s.shots.length === before + 1) seen.push(a.bitmap)
        }
        expect(s.shots.map((x) => x.captured)).toEqual(seen)
      }),
    )
  })

  it('setThumbnail/setPrint change only their own field and never the count', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 4 }),
        fc.nat(3),
        fc.boolean(),
        (n, idx, useThumb) => {
          let s = run(initialState, [{ type: 'starting' }, { type: 'ready' }])
          for (let i = 0; i < n; i++) s = reduce(s, { type: 'shot', bitmap: bmp(i) })
          const i = idx % n
          const replacement = img(99)
          const next = reduce(s, useThumb
            ? { type: 'set-thumb', index: i, image: replacement }
            : { type: 'set-print', index: i, image: replacement })
          expect(next.shots.length).toBe(s.shots.length)
          next.shots.forEach((shot, j) => {
            expect(shot.captured).toBe(s.shots[j].captured)
            if (j !== i) expect(shot).toEqual(s.shots[j])
          })
          if (useThumb) {
            expect(next.shots[i].thumb).toBe(replacement)
            expect(next.shots[i].print).toBe(s.shots[i].print)
          } else {
            expect(next.shots[i].print).toBe(replacement)
            expect(next.shots[i].thumb).toBe(s.shots[i].thumb)
          }
        },
      ),
    )
  })

  it('throws RangeError for uncaptured or out-of-range indexes', () => {
    const s = run(initialState, [{ type: 'starting' }, { type: 'ready' }, { type: 'shot', bitmap: bmp(1) }])
    for (const index of [-1, 1, 4, 1.5, NaN]) {
      expect(() => reduce(s, { type: 'set-thumb', index, image: img(1) })).toThrow(RangeError)
      expect(() => reduce(s, { type: 'set-print', index, image: img(1) })).toThrow(RangeError)
    }
  })

  it('shows the complete tray before going to done and ignores a fifth shot', () => {
    let s = run(initialState, [{ type: 'starting' }, { type: 'ready' }])
    for (let i = 0; i < 5; i++) s = reduce(s, { type: 'shot', bitmap: bmp(i) })
    expect(s.shots).toHaveLength(4)
    expect(s.phase).toBe('reviewing')
    s = reduce(s, { type: 'complete' })
    expect(s.phase).toBe('done')
  })

  it('locks the frame after the first shot', () => {
    let s = run(initialState, [{ type: 'starting' }, { type: 'ready' }, { type: 'set-frame', frame: 'ribbon' }])
    expect(s.frame).toBe('ribbon')
    s = run(s, [{ type: 'shot', bitmap: bmp(0) }, { type: 'set-frame', frame: 'diary' }])
    expect(s.frame).toBe('ribbon')
  })

  it('filter follows the same lock rule and unlocks when all four shots exist', () => {
    let s = run(initialState, [{ type: 'starting' }, { type: 'ready' }])
    expect(s.filter).toBe('none')
    s = reduce(s, { type: 'set-filter', filter: 'filter:japanese-sakura' })
    expect(s.filter).toBe('filter:japanese-sakura')
    s = reduce(s, { type: 'shot', bitmap: bmp(0) })
    s = reduce(s, { type: 'set-filter', filter: 'effect:vhs' })
    expect(s.filter).toBe('filter:japanese-sakura')
    for (let i = 1; i < 4; i++) s = reduce(s, { type: 'shot', bitmap: bmp(i) })
    expect(s.phase).toBe('reviewing')
    s = reduce(s, { type: 'complete' })
    expect(s.phase).toBe('done')
    s = reduce(s, { type: 'set-filter', filter: 'effect:vhs' })
    s = reduce(s, { type: 'set-frame', frame: 'diary' })
    expect(s).toMatchObject({ filter: 'effect:vhs', frame: 'diary' })
    expect(s.shots).toHaveLength(4)
  })

  it('retake preserves three shots and replaces only the selected index', () => {
    let s = run(initialState, [{ type: 'starting' }, { type: 'ready' }])
    for (let i = 0; i < 4; i++) s = reduce(s, { type: 'shot', bitmap: bmp(i) })
    s = reduce(s, { type: 'complete' })
    const before = s.shots
    s = reduce(s, { type: 'retake', index: 2 })
    expect(s).toMatchObject({ phase: 'starting', retakeIndex: 2 })
    s = reduce(s, { type: 'ready' })
    s = reduce(s, { type: 'countdown', value: 3 })
    s = reduce(s, { type: 'capturing' })
    const replacement = bmp(9)
    s = reduce(s, { type: 'shot', bitmap: replacement })
    expect(s.phase).toBe('reviewing')
    expect(s.retakeIndex).toBeNull()
    expect(s.shots.map((shot) => shot.captured)).toEqual([
      before[0].captured,
      before[1].captured,
      replacement,
      before[3].captured,
    ])
  })

  it('loads, reorders and replaces four local photos without opening a camera', () => {
    const loaded = [bmp(0), bmp(1), bmp(2), bmp(3)]
    let state = reduce(initialState, { type: 'load-photos', bitmaps: loaded })
    expect(state.phase).toBe('done')
    expect(state.shots.map((shot) => shot.captured)).toEqual(loaded)
    state = reduce(state, { type: 'reorder-photos', from: 3, to: 1 })
    expect(state.shots.map((shot) => shot.captured)).toEqual([loaded[0], loaded[3], loaded[1], loaded[2]])
    const replacement = bmp(9)
    state = reduce(state, { type: 'replace-photo', index: 2, bitmap: replacement })
    expect(state.shots.map((shot) => shot.captured)).toEqual([loaded[0], loaded[3], replacement, loaded[2]])
  })

  it('ignores everything after end', () => {
    const s = run(initialState, [{ type: 'starting' }, { type: 'end' }])
    expect(reduce(s, { type: 'ready' })).toBe(s)
    expect(reduce(s, { type: 'shot', bitmap: bmp(1) })).toBe(s)
  })
})
