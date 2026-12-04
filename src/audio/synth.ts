/** All sounds are synthesized with Web Audio. No audio files. */

import { mute } from './mute.ts'
import type { SoundName } from './sounds.ts'

export interface PlayOptions {
  volume?: number
  durationMs?: number
}

export interface Synth {
  /** Create or resume the AudioContext. Call only from a user gesture. */
  unlock(): void
  shutter(volume?: number): void
  /** Play a named synthesized sound. `silence` ducks master gain; `stop` stops everything. */
  play(name: SoundName, opts?: PlayOptions): void
  /** Stop all one-shots and clear any duck. */
  stopAll(): void
  tick(): void
  /** One step of the strip printer: a short, soft mechanical click and rattle. */
  printerStep(volume?: number): void
  /** Clamp the master gain to a value from 0 to 1. */
  setCap(value: number): void
  setMuted(muted: boolean): void
  readonly muted: boolean
  close(): void
}

type CtxFactory = () => AudioContext

function defaultFactory(): AudioContext {
  const Ctor =
    (globalThis as { AudioContext?: typeof AudioContext }).AudioContext ??
    (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) throw new Error('Web Audio unavailable')
  return new Ctor()
}

export function createSynth(factory: CtxFactory = defaultFactory): Synth {
  let ctx: AudioContext | null = null
  let unavailable = false
  let cap = 0.3

  const safe = (fn: () => void) => {
    try {
      fn()
    } catch {
      /* continue silently */
    }
  }

  const active = (): AudioContext | null => (mute.get() || unavailable ? null : ctx)

  let master: GainNode | null = null
  const sources = new Set<AudioScheduledSourceNode>()

  const out = (c: AudioContext): AudioNode => {
    if (!master) {
      master = c.createGain()
      master.gain.value = cap
      master.connect(c.destination)
    }
    return master
  }

  const track = (node: AudioScheduledSourceNode) => {
    sources.add(node)
    node.onended = () => sources.delete(node)
  }

  const tone = (
    c: AudioContext,
    freq: number,
    start: number,
    dur: number,
    peak: number,
    type: OscillatorType = 'sine',
  ) => {
    const oscillator = c.createOscillator()
    const gain = c.createGain()
    oscillator.type = type
    oscillator.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur)
    oscillator.connect(gain).connect(out(c))
    oscillator.start(start)
    oscillator.stop(start + dur + 0.02)
    track(oscillator)
  }

  // A minor pentatonic phrase (A4 C5 D5 E5 G5)
  const PHRASE = [440, 523.25, 587.33, 659.25, 783.99]

  const stopAllNow = () => {
    for (const source of sources) {
      try {
        source.stop()
      } catch {
        /* already stopped */
      }
    }
    sources.clear()
    if (master && ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setValueAtTime(cap, ctx.currentTime)
    }
  }

  const unsubscribeMute = mute.subscribe(() => {
    if (mute.get()) safe(stopAllNow)
  })

  const api: Synth = {
    play(name, opts) {
      const c = active()
      if (!c) return
      safe(() => {
        const t = c.currentTime
        const v = opts?.volume
        const vol = (fallback: number) => (typeof v === 'number' && v >= 0 ? v : fallback)
        switch (name) {
          case 'jingle':
          case 'jingle-detuned': {
            const k = name === 'jingle' ? 1 : Math.pow(2, 40 / 1200)
            PHRASE.forEach((frequency, i) =>
              tone(c, frequency * k, t + i * 0.16, 0.3, vol(0.1), 'triangle'),
            )
            break
          }
          case 'jingle-flat': {
            // the last note a quarter tone (50 cents) low
            const flat = Math.pow(2, -50 / 1200)
            PHRASE.forEach((frequency, i) =>
              tone(
                c,
                i === PHRASE.length - 1 ? frequency * flat : frequency,
                t + i * 0.16,
                0.3,
                vol(0.1),
                'triangle',
              ),
            )
            break
          }
          case 'tick':
            tone(c, 880, t, 0.07, vol(0.12))
            break
          case 'knock': {
            const oscillator = c.createOscillator()
            const gain = c.createGain()
            oscillator.frequency.setValueAtTime(110, t)
            oscillator.frequency.exponentialRampToValueAtTime(45, t + 0.12)
            gain.gain.setValueAtTime(vol(0.4), t)
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15)
            oscillator.connect(gain).connect(out(c))
            oscillator.start(t)
            oscillator.stop(t + 0.16)
            track(oscillator)
            break
          }
          case 'shutter':
            api.shutter(v)
            break
          case 'silence': {
            const duration = Math.max(0, (opts?.durationMs ?? 1000) / 1000)
            const output = out(c) as GainNode
            output.gain.cancelScheduledValues(t)
            output.gain.setValueAtTime(0, t)
            output.gain.setValueAtTime(cap, t + duration)
            break
          }
          case 'stop':
            stopAllNow()
            break
        }
      })
    },
    stopAll() {
      safe(stopAllNow)
    },
    get muted() {
      return mute.get()
    },
    setMuted(value) {
      mute.set(value)
    },
    setCap(value) {
      cap = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
      if (master && ctx) {
        safe(() => {
          master!.gain.cancelScheduledValues(ctx!.currentTime)
          master!.gain.setValueAtTime(cap, ctx!.currentTime)
        })
      }
    },
    unlock() {
      if (unavailable) return
      safe(() => {
        try {
          ctx ??= factory()
        } catch (error) {
          unavailable = true
          throw error
        }
        if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      })
    },
    shutter(volume) {
      const c = active()
      if (!c) return
      safe(() => {
        const scale = typeof volume === 'number' && volume >= 0 ? volume / 0.5 : 1
        const t = c.currentTime
        const len = Math.max(1, Math.floor(c.sampleRate * 0.08))
        const buffer = c.createBuffer(1, len, c.sampleRate)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
        const noise = c.createBufferSource()
        noise.buffer = buffer
        const band = c.createBiquadFilter()
        band.type = 'bandpass'
        band.frequency.value = 2400
        const gain = c.createGain()
        gain.gain.setValueAtTime(Math.max(0.0002, 0.5 * scale), t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08)
        noise.connect(band).connect(gain).connect(out(c))
        noise.start(t)
        noise.stop(t + 0.09)
        track(noise)

        const click = c.createOscillator()
        const clickGain = c.createGain()
        click.frequency.setValueAtTime(180, t)
        click.frequency.exponentialRampToValueAtTime(60, t + 0.04)
        clickGain.gain.setValueAtTime(Math.max(0.0002, 0.4 * scale), t)
        clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
        click.connect(clickGain).connect(out(c))
        click.start(t)
        click.stop(t + 0.06)
        track(click)
      })
    },
    printerStep(volume = 1) {
      const c = active()
      if (!c) return
      safe(() => {
        const scale = Number.isFinite(volume) ? Math.max(0, volume) : 1
        const t = c.currentTime
        const len = Math.max(1, Math.floor(c.sampleRate * 0.035))
        const buffer = c.createBuffer(1, len, c.sampleRate)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
        const noise = c.createBufferSource()
        noise.buffer = buffer
        const band = c.createBiquadFilter()
        band.type = 'bandpass'
        band.frequency.value = 1400
        band.Q.value = 2
        const gain = c.createGain()
        gain.gain.setValueAtTime(0.16 * scale, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035)
        noise.connect(band).connect(gain).connect(out(c))
        noise.start(t)
        noise.stop(t + 0.04)
        track(noise)

        const blip = c.createOscillator()
        const blipGain = c.createGain()
        blip.type = 'square'
        blip.frequency.setValueAtTime(90, t)
        blipGain.gain.setValueAtTime(0.05 * scale, t)
        blipGain.gain.exponentialRampToValueAtTime(0.001, t + 0.025)
        blip.connect(blipGain).connect(out(c))
        blip.start(t)
        blip.stop(t + 0.03)
        track(blip)
      })
    },
    tick() {
      const c = active()
      if (!c) return
      safe(() => {
        const t = c.currentTime
        const oscillator = c.createOscillator()
        const gain = c.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.value = 880
        gain.gain.setValueAtTime(0.12, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06)
        oscillator.connect(gain).connect(out(c))
        oscillator.start(t)
        oscillator.stop(t + 0.07)
        track(oscillator)
      })
    },
    close() {
      unsubscribeMute()
      const c = ctx
      ctx = null
      master = null
      sources.clear()
      if (c) void c.close().catch(() => {})
    },
  }
  return api
}
