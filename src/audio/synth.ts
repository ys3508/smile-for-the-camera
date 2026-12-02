/** All sounds are synthesized with Web Audio. No audio files. */

export interface Synth {
  /** Create or resume the AudioContext. Call only from a user gesture. */
  unlock(): void
  shutter(): void
  tick(): void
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

  return {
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
    shutter() {
      const c = active()
      if (!c) return
      safe(() => {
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
        g.gain.setValueAtTime(0.5, t)
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.08)
        noise.connect(band).connect(g).connect(c.destination)
        noise.start(t)
        noise.stop(t + 0.09)

        const click = c.createOscillator()
        const cg = c.createGain()
        click.frequency.setValueAtTime(180, t)
        click.frequency.exponentialRampToValueAtTime(60, t + 0.04)
        cg.gain.setValueAtTime(0.4, t)
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
        click.connect(cg).connect(c.destination)
        click.start(t)
        click.stop(t + 0.06)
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
      if (c) void c.close().catch(() => {})
    },
  }
}
