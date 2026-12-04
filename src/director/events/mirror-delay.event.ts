import type { HorrorEvent } from '../types'

const RAMP_MS = [0, 70, 140, 210, 280, 350] as const
const RAMP_STEP_MS = 400

export const event: HorrorEvent = {
  id: 'mirror-delay',
  phase: 'UNEASE',
  intensity: 'both',
  sudden: false,
  describe: 'The mirror delay ramps from 0 to 350 ms.',
  run: () =>
    RAMP_MS.map((ms, i) => ({
      delayMs: i * RAMP_STEP_MS,
      source: 'mirror-delay',
      kind: 'compositor' as const,
      op: 'setMirrorDelay' as const,
      ms,
    })),
}
