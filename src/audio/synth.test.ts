import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mute } from './mute.ts'
import { createSynth } from './synth.ts'
import { SOUND_NAMES } from './sounds.ts'

function fakeCtx(state: 'running' | 'suspended' = 'suspended') {
  const node = () => {
    const n: Record<string, unknown> = {
      connect: vi.fn((x: unknown) => x),
      start: vi.fn(),
      stop: vi.fn(),
      Q: { value: 0 },
      frequency: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      gain: {
        value: 0,
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
        cancelScheduledValues: vi.fn(),
      },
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

beforeEach(() => mute.set(false))
afterEach(() => mute.set(false))

describe('synth', () => {
  it('creates no context until unlock() and stays silent before it', () => {
    const factory = vi.fn(() => fakeCtx() as unknown as AudioContext)
    const synth = createSynth(factory)
    synth.shutter()
    synth.tick()
    expect(factory).not.toHaveBeenCalled()
  })

  it('unlock creates once and resumes a suspended context', () => {
    const context = fakeCtx('suspended')
    const factory = vi.fn(() => context as unknown as AudioContext)
    const synth = createSynth(factory)
    synth.unlock()
    synth.unlock()
    expect(factory).toHaveBeenCalledTimes(1)
    expect(context.resume).toHaveBeenCalled()
  })

  it('plays shutter and tick, and the mute setter silences them', () => {
    const context = fakeCtx('running')
    const synth = createSynth(() => context as unknown as AudioContext)
    synth.unlock()
    synth.shutter()
    expect(context.createBufferSource).toHaveBeenCalledTimes(1)
    synth.tick()
    expect(context.createOscillator).toHaveBeenCalledTimes(2)
    synth.setMuted(true)
    expect(synth.muted).toBe(true)
    synth.shutter()
    synth.tick()
    expect(context.createBufferSource).toHaveBeenCalledTimes(1)
    expect(context.createOscillator).toHaveBeenCalledTimes(2)
  })

  it('the in-memory global mute silences every synth', () => {
    const firstContext = fakeCtx('running')
    const secondContext = fakeCtx('running')
    const first = createSynth(() => firstContext as unknown as AudioContext)
    const second = createSynth(() => secondContext as unknown as AudioContext)
    first.unlock()
    second.unlock()
    mute.set(true)
    first.shutter()
    second.shutter()
    expect(firstContext.createBufferSource).not.toHaveBeenCalled()
    expect(secondContext.createBufferSource).not.toHaveBeenCalled()
    expect(first.muted).toBe(true)
    expect(second.muted).toBe(true)
    mute.set(false)
    first.shutter()
    second.shutter()
    expect(firstContext.createBufferSource).toHaveBeenCalledTimes(1)
    expect(secondContext.createBufferSource).toHaveBeenCalledTimes(1)
  })

  it('printerStep plays a scaled mechanical click and respects mute', () => {
    const context = fakeCtx('running')
    const synth = createSynth(() => context as unknown as AudioContext)
    synth.printerStep(0.5) // before unlock: silent
    expect(context.createBufferSource).not.toHaveBeenCalled()
    synth.unlock()
    synth.printerStep(0.5)
    expect(context.createBufferSource).toHaveBeenCalledTimes(1)
    expect(context.createOscillator).toHaveBeenCalledTimes(1)
    synth.setMuted(true)
    synth.printerStep(0.5)
    expect(context.createBufferSource).toHaveBeenCalledTimes(1)
  })

  it('exports only finite one-shot sound names', () => {
    expect(SOUND_NAMES).toHaveLength(8)
    expect(SOUND_NAMES).not.toEqual(expect.arrayContaining(['room-tone', 'drone', 'printer-hum', 'dim-hum']))
    expect(SOUND_NAMES.some((name) => /burst|scream/.test(name))).toBe(false)
  })

  it('play handles every name, respects mute and stays silent before unlock', () => {
    const context = fakeCtx('running')
    const synth = createSynth(() => context as unknown as AudioContext)
    synth.play('jingle')
    expect(context.createOscillator).not.toHaveBeenCalled()
    synth.unlock()
    for (const name of SOUND_NAMES) {
      expect(() => synth.play(name, { volume: 0.2, durationMs: 100 })).not.toThrow()
    }
    const made = context.createOscillator.mock.calls.length
    expect(made).toBeGreaterThan(10)
    synth.setMuted(true)
    synth.play('knock')
    expect(context.createOscillator).toHaveBeenCalledTimes(made)
  })

  it('clamps the master gain cap', () => {
    const context = fakeCtx('running')
    const synth = createSynth(() => context as unknown as AudioContext)
    synth.unlock()
    synth.play('silence', { durationMs: 100 })
    const master = context.createGain.mock.results[0]!.value as {
      gain: {
        value: number
        setValueAtTime: ReturnType<typeof vi.fn>
      }
    }
    expect(master.gain.value).toBe(0.3)
    synth.setCap(0.2)
    expect(master.gain.setValueAtTime).toHaveBeenLastCalledWith(0.2, 0)
    synth.setCap(4)
    expect(master.gain.setValueAtTime).toHaveBeenLastCalledWith(1, 0)
    synth.setCap(-2)
    expect(master.gain.setValueAtTime).toHaveBeenLastCalledWith(0, 0)
  })

  it('shutter accepts a volume and still works without one', () => {
    const context = fakeCtx('running')
    const synth = createSynth(() => context as unknown as AudioContext)
    synth.unlock()
    synth.shutter(0.2)
    synth.shutter()
    expect(context.createBufferSource).toHaveBeenCalledTimes(2)
  })

  it('stopAll stops one-shots and clears the duck; stop does the same', () => {
    const context = fakeCtx('running')
    const synth = createSynth(() => context as unknown as AudioContext)
    synth.unlock()
    synth.play('silence', { durationMs: 2000 })
    synth.play('jingle')
    const oscillators = context.createOscillator.mock.results.map(
      (result) => result.value as { stop: ReturnType<typeof vi.fn> },
    )
    expect(oscillators).toHaveLength(5)
    const master = context.createGain.mock.results[0]!.value as {
      gain: { setValueAtTime: ReturnType<typeof vi.fn>; cancelScheduledValues: ReturnType<typeof vi.fn> }
    }
    expect(master.gain.setValueAtTime).toHaveBeenCalledWith(0, 0)
    expect(master.gain.setValueAtTime).toHaveBeenCalledWith(0.3, 2)
    synth.stopAll()
    for (const oscillator of oscillators) expect(oscillator.stop).toHaveBeenCalledTimes(2)
    expect(master.gain.setValueAtTime).toHaveBeenLastCalledWith(0.3, 0)

    synth.tick()
    const tick = context.createOscillator.mock.results.at(-1)!.value as { stop: ReturnType<typeof vi.fn> }
    synth.play('stop')
    expect(tick.stop).toHaveBeenCalledTimes(2)
  })

  it('continues silently when Web Audio is unavailable', () => {
    const synth = createSynth(() => {
      throw new Error('nope')
    })
    expect(() => {
      synth.unlock()
      synth.shutter()
      synth.tick()
      synth.printerStep()
      synth.setCap(0.2)
    }).not.toThrow()
  })
})
