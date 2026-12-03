import type { Effect, HorrorEvent } from '../types'

const RAMP_MS = [0, 70, 140, 210, 280, 350] as const
const RAMP_STEP_MS = 400

export const event: HorrorEvent = {
  id: 'mirror-delay',
  phase: 'UNEASE',
  intensity: 'both',
  sudden: false,
  describe: 'The mirror delay ramps from 0 to 350 ms while a very low drone starts.',
  run: () => {
    const effects: Effect[] = RAMP_MS.map((ms, i) => ({
      delayMs: i * RAMP_STEP_MS,
      source: 'mirror-delay',
      kind: 'compositor',
      op: 'setMirrorDelay',
      ms,
    }))
    effects.push({ delayMs: 0, source: 'mirror-delay', kind: 'audio', sound: 'drone', volume: 0.1 })
    return effects
  },
}
