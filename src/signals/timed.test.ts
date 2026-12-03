import { describe, expect, it, vi } from 'vitest'
import { createTimedSignals } from './index'

describe('createTimedSignals', () => {
  it('rests at smile 0, no blink, no face', () => {
    const s = createTimedSignals()
    expect(s.smile).toBe(0)
    expect(s.blink).toBe(false)
    expect(s.facePresent).toBe(false)
  })

  it('never notifies, even across start and stop', () => {
    const s = createTimedSignals()
    const listener = vi.fn()
    s.subscribe(listener)
    s.start()
    s.stop()
    expect(listener).not.toHaveBeenCalled()
    expect(s.smile).toBe(0)
  })

  it('subscribe returns a disposer that can be called repeatedly', () => {
    const s = createTimedSignals()
    const dispose = s.subscribe(() => {})
    expect(typeof dispose).toBe('function')
    dispose()
    expect(() => dispose()).not.toThrow()
  })
})
