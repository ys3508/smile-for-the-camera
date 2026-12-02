import { describe, expect, it, vi } from 'vitest'
import { createSynth } from './synth.ts'

function fakeCtx(state: 'running' | 'suspended' = 'suspended') {
  const node = () => {
    const n: Record<string, unknown> = {
      connect: vi.fn((x: unknown) => x),
      start: vi.fn(),
      stop: vi.fn(),
      Q: { value: 0 },
      frequency: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      gain: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    }
    n.connect = vi.fn(() => n)
    return n
  }
  return {
    state,
    currentTime: 0,
    sampleRate: 8000,
    destination: {},
    resume: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
    createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(640) })),
    createBufferSource: vi.fn(node),
    createBiquadFilter: vi.fn(node),
    createGain: vi.fn(node),
    createOscillator: vi.fn(node),
  }
}

describe('synth', () => {
  it('creates no context until unlock() and stays silent before it', () => {
    const factory = vi.fn(() => fakeCtx() as unknown as AudioContext)
    const s = createSynth(factory)
    s.shutter()
    s.tick()
    expect(factory).not.toHaveBeenCalled()
  })

  it('unlock creates once and resumes a suspended context', () => {
    const c = fakeCtx('suspended')
    const factory = vi.fn(() => c as unknown as AudioContext)
    const s = createSynth(factory)
    s.unlock()
    s.unlock()
    expect(factory).toHaveBeenCalledTimes(1)
    expect(c.resume).toHaveBeenCalled()
  })

  it('plays shutter and tick, and mute silences them', () => {
    const c = fakeCtx('running')
    const s = createSynth(() => c as unknown as AudioContext)
    s.unlock()
    s.shutter()
    expect(c.createBufferSource).toHaveBeenCalledTimes(1)
    s.tick()
    expect(c.createOscillator).toHaveBeenCalledTimes(2)
    s.setMuted(true)
    expect(s.muted).toBe(true)
    s.shutter()
    s.tick()
    expect(c.createBufferSource).toHaveBeenCalledTimes(1)
    expect(c.createOscillator).toHaveBeenCalledTimes(2)
  })

  it('printerStep plays a soft mechanical click (noise tick plus a low square blip) and respects mute', () => {
    const c = fakeCtx('running')
    const s = createSynth(() => c as unknown as AudioContext)
    s.printerStep() // before unlock: silent
    expect(c.createBufferSource).not.toHaveBeenCalled()
    s.unlock()
    s.printerStep()
    expect(c.createBufferSource).toHaveBeenCalledTimes(1)
    expect(c.createOscillator).toHaveBeenCalledTimes(1)
    s.setMuted(true)
    s.printerStep()
    expect(c.createBufferSource).toHaveBeenCalledTimes(1)
  })

  it('continues silently when Web Audio is unavailable', () => {
    const s = createSynth(() => {
      throw new Error('nope')
    })
    expect(() => {
      s.unlock()
      s.shutter()
      s.tick()
      s.printerStep()
    }).not.toThrow()
  })
})
