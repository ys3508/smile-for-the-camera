import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Booth } from '../booth/index.ts'
import type { Synth } from '../audio/synth.ts'
import { initialView, reduceView, restoreFade, withReceipt, withStrip } from './otherView.ts'
import type { UiEffect } from './otherView.ts'
import { createDirectorStore } from './useDirector.ts'

type Bare<T> = T extends unknown ? Omit<T, 'kind' | 'delayMs' | 'source' | 'sudden'> : never
const fx = (e: Bare<UiEffect>) => ({ kind: 'ui', delayMs: 0, source: 'core', ...e }) as UiEffect

describe('otherView reducer', () => {
  it('stores what the Director said', () => {
    let v = initialView
    v = reduceView(v, fx({ op: 'consent', intensity: 'full', lines: ['a', 'b'] }))
    expect(v).toMatchObject({ consentOpen: true, consentIntensity: 'full', consentLines: ['a', 'b'] })
    v = reduceView(v, fx({ op: 'prompt', text: 'Smile', fiction: true }))
    expect(v).toMatchObject({ consentOpen: false, prompt: 'Smile', promptFiction: true })
    v = reduceView(v, fx({ op: 'kaomoji', text: '(>ᴗ<)' }))
    v = reduceView(v, fx({ op: 'chip', text: 'faces: 1' }))
    v = reduceView(v, fx({ op: 'countdown', values: [3, 2, 1, 0], stepMs: 1000, holdLastMs: 500 }))
    v = reduceView(v, fx({ op: 'progress', value: 0.4 }))
    v = reduceView(v, fx({ op: 'blob', step: 2, of: 5 }))
    v = reduceView(v, fx({ op: 'eyes', target: 'blob' }))
    v = reduceView(v, fx({ op: 'fade', level: 0.5, ms: 300, holdUntil: 'shot' }))
    v = reduceView(v, fx({ op: 'receipt-buttons' }))
    v = reduceView(v, fx({ op: 'navigate', to: 'sweet' }))
    expect(v).toMatchObject({
      kaomoji: '(>ᴗ<)',
      chip: 'faces: 1',
      countdownOverride: { values: [3, 2, 1, 0], stepMs: 1000, holdLastMs: 500 },
      progress: 0.4,
      blob: { step: 2, of: 5 },
      eyes: 'blob',
      fade: 0.5,
      fadeMs: 300,
      receiptButtons: true,
      navigateTo: 'sweet',
    })
    expect(restoreFade(v).fade).toBe(1)
  })

  it('does not mutate its input and clears the chip with null', () => {
    const before = reduceView(initialView, fx({ op: 'chip', text: 'x' }))
    const after = reduceView(before, fx({ op: 'chip', text: null }))
    expect(before.chip).toBe('x')
    expect(after.chip).toBeNull()
  })

  it('holds the developed strip and receipt slots', () => {
    const blob = new Blob(['x'])
    const img = {} as never
    const v = withReceipt(withStrip(initialView, blob), img)
    expect(v.strip).toBe(blob)
    expect(v.receipt).toBe(img)
  })
})

function fakeBooth() {
  return {
    state: { shots: [] },
    cameraLive: false,
    start: vi.fn(async () => {}),
    end: vi.fn(),
    stopCamera: vi.fn(),
    onShot: vi.fn(() => () => {}),
    onFlash: vi.fn(() => () => {}),
    onChange: vi.fn(() => () => {}),
    buildStrip: vi.fn(),
  }
}

describe('director store', () => {
  afterEach(() => vi.useRealTimers())

  it('builds the booth and starts the camera only after `start`', () => {
    const synth = { unlock: vi.fn(), play: vi.fn(), stopAll: vi.fn(), shutter: vi.fn(), setCap: vi.fn() } as unknown as Synth
    const booth = fakeBooth()
    const make = vi.fn(() => booth as unknown as Booth)
    const store = createDirectorStore(make, () => undefined, synth)

    store.dispatch({ type: 'enter' })
    store.dispatch({ type: 'setIntensity', intensity: 'full' })
    expect(synth.setCap).toHaveBeenLastCalledWith(0.35)
    expect(store.getSnapshot().state.phase).toBe('CONSENT')
    expect(store.getSnapshot().view.consentOpen).toBe(true)
    expect(make).not.toHaveBeenCalled()
    expect(booth.start).not.toHaveBeenCalled()

    store.dispatch({ type: 'start' })
    expect(synth.setCap).toHaveBeenLastCalledWith(0.35)
    expect(store.getSnapshot().state.phase).toBe('SWEET')
    expect(make).toHaveBeenCalledTimes(1)
    expect(booth.start).toHaveBeenCalledTimes(1)
    expect(booth.onShot).toHaveBeenCalled() // attached
    expect(store.getSnapshot().booth).toBe(booth)

    store.dispose()
    expect(booth.end).toHaveBeenCalled()
    expect(store.getSnapshot().booth).toBeNull()
  })

  it('surfaces the navigate effect on exit', () => {
    const booth = fakeBooth()
    const onNavigate = vi.fn()
    const synth = { unlock: vi.fn(), play: vi.fn(), stopAll: vi.fn(), shutter: vi.fn(), setCap: vi.fn() } as unknown as Synth
    const store = createDirectorStore(() => booth as unknown as Booth, () => onNavigate, synth)
    store.dispatch({ type: 'enter' })
    store.dispatch({ type: 'start' })
    expect(synth.setCap).toHaveBeenLastCalledWith(0.2)
    store.dispatch({ type: 'exit' })
    expect(onNavigate).toHaveBeenCalledWith('sweet')
    expect(store.getSnapshot().view.navigateTo).toBe('sweet')
    expect(store.getSnapshot().booth).toBeNull()
    expect(booth.end).toHaveBeenCalled()
  })
})
