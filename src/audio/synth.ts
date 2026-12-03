/** All sounds are synthesized with Web Audio. No audio files. */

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
  /** Stop all loops and one-shots and clear any duck. */
  stopAll(): void
  tick(): void
  /** One step of the strip printer: a short, soft mechanical click and rattle. */
  printerStep(): void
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
  let muted = false
  let unavailable = false

  const safe = (fn: () => void) => {
    try {
      fn()
    } catch {
      /* continue silently */
    }
  }

  const active = (): AudioContext | null => (muted || unavailable ? null : ctx)

  let master: GainNode | null = null
  const sources = new Set<AudioScheduledSourceNode>()

  const out = (c: AudioContext): AudioNode => {
    if (!master) {
      master = c.createGain()
      master.gain.value = 1
      master.connect(c.destination)
    }
    return master
  }

  const track = (n: AudioScheduledSourceNode) => {
    sources.add(n)
    n.onended = () => sources.delete(n)
  }

  const tone = (
    c: AudioContext,
    freq: number,
    start: number,
    dur: number,
    peak: number,
    type: OscillatorType = 'sine',
  ) => {
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, start)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + 0.02)
    g.gain.exponentialRampToValueAtTime(0.001, start + dur)
    o.connect(g).connect(out(c))
    o.start(start)
    o.stop(start + dur + 0.02)
    track(o)
  }

  const loop = (c: AudioContext, freqs: number[], peak: number, cutoff: number) => {
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = cutoff
    const g = c.createGain()
    g.gain.value = peak
    lp.connect(g).connect(out(c))
    for (const f of freqs) {
      const o = c.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      o.connect(lp)
      o.start(c.currentTime)
      track(o)
    }
  }

  // A minor pentatonic phrase (A4 C5 D5 E5 G5)
  const PHRASE = [440, 523.25, 587.33, 659.25, 783.99]

  const stopAllNow = () => {
    for (const n of sources) {
      try {
        n.stop()
      } catch {
        /* already stopped */
      }
    }
    sources.clear()
    if (master && ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setValueAtTime(1, ctx.currentTime)
    }
  }

  const api: Synth = {
    play(name, opts) {
      const c = active()
      if (!c) return
      safe(() => {
        const t = c.currentTime
        const v = opts?.volume
        const vol = (d: number) => (typeof v === 'number' && v >= 0 ? v : d)
        switch (name) {
          case 'jingle':
          case 'jingle-detuned': {
            const k = name === 'jingle' ? 1 : Math.pow(2, 40 / 1200)
            PHRASE.forEach((f, i) => tone(c, f * k, t + i * 0.16, 0.3, vol(0.1), 'triangle'))
            break
          }
          case 'jingle-flat': {
            // the last note a quarter tone (50 cents) low
            const flat = Math.pow(2, -50 / 1200)
            PHRASE.forEach((f, i) =>
              tone(c, i === PHRASE.length - 1 ? f * flat : f, t + i * 0.16, 0.3, vol(0.1), 'triangle'),
            )
            break
          }
          case 'room-tone':
            loop(c, [55, 82.5], vol(0.05), 220)
            break
          case 'drone':
            loop(c, [40, 60.2], vol(0.08), 160)
            break
          case 'printer-hum':
            loop(c, [120, 180], vol(0.025), 400)
            break
          case 'dim-hum':
            loop(c, [60], vol(0.03), 200)
            break
          case 'tick':
            tone(c, 880, t, 0.07, vol(0.12))
            break
          case 'knock': {
            const o = c.createOscillator()
            const g = c.createGain()
            o.frequency.setValueAtTime(110, t)
            o.frequency.exponentialRampToValueAtTime(45, t + 0.12)
            g.gain.setValueAtTime(vol(0.4), t)
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.15)
            o.connect(g).connect(out(c))
            o.start(t)
            o.stop(t + 0.16)
            track(o)
            break
          }
          case 'shutter':
            api.shutter(v)
            break
          case 'silence': {
            const dur = Math.max(0, (opts?.durationMs ?? 1000) / 1000)
            const m = out(c) as GainNode
            m.gain.cancelScheduledValues(t)
            m.gain.setValueAtTime(0, t)
            m.gain.setValueAtTime(1, t + dur)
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
      return muted
    },
    setMuted(m) {
      muted = m
    },
    unlock() {
      if (unavailable) return
      safe(() => {
        try {
          ctx ??= factory()
        } catch (e) {
          unavailable = true
          throw e
        }
        if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      })
    },
    shutter(volume) {
      const c = active()
      if (!c) return
      safe(() => {
        const k = typeof volume === 'number' && volume >= 0 ? volume / 0.5 : 1
        const t = c.currentTime
        const len = Math.max(1, Math.floor(c.sampleRate * 0.08))
        const buf = c.createBuffer(1, len, c.sampleRate)
        const data = buf.getChannelData(0)
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
        const noise = c.createBufferSource()
        noise.buffer = buf
        const band = c.createBiquadFilter()
        band.type = 'bandpass'
        band.frequency.value = 2400
        const g = c.createGain()
        g.gain.setValueAtTime(Math.max(0.0002, 0.5 * k), t)
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.08)
        noise.connect(band).connect(g).connect(out(c))
        noise.start(t)
        noise.stop(t + 0.09)

        const click = c.createOscillator()
        const cg = c.createGain()
        click.frequency.setValueAtTime(180, t)
        click.frequency.exponentialRampToValueAtTime(60, t + 0.04)
        cg.gain.setValueAtTime(Math.max(0.0002, 0.4 * k), t)
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
        click.connect(cg).connect(out(c))
        click.start(t)
        click.stop(t + 0.06)
      })
    },
    printerStep() {
      const c = active()
      if (!c) return
      safe(() => {
        const t = c.currentTime
        const len = Math.max(1, Math.floor(c.sampleRate * 0.035))
        const buf = c.createBuffer(1, len, c.sampleRate)
        const data = buf.getChannelData(0)
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
        const noise = c.createBufferSource()
        noise.buffer = buf
        const band = c.createBiquadFilter()
        band.type = 'bandpass'
        band.frequency.value = 1400
        band.Q.value = 2
        const g = c.createGain()
        g.gain.setValueAtTime(0.16, t)
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.035)
        noise.connect(band).connect(g).connect(c.destination)
        noise.start(t)
        noise.stop(t + 0.04)

        const blip = c.createOscillator()
        const bg = c.createGain()
        blip.type = 'square'
        blip.frequency.setValueAtTime(90, t)
        bg.gain.setValueAtTime(0.05, t)
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.025)
        blip.connect(bg).connect(c.destination)
        blip.start(t)
        blip.stop(t + 0.03)
      })
    },
    tick() {
      const c = active()
      if (!c) return
      safe(() => {
        const t = c.currentTime
        const o = c.createOscillator()
        const g = c.createGain()
        o.type = 'sine'
        o.frequency.value = 880
        g.gain.setValueAtTime(0.12, t)
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.06)
        o.connect(g).connect(c.destination)
        o.start(t)
        o.stop(t + 0.07)
      })
    },
    close() {
      const c = ctx
      ctx = null
      master = null
      sources.clear()
      if (c) void c.close().catch(() => {})
    },
  }
  return api
}
