import { HOLD_ZERO_EXTRA_MS } from '../timeline'
import type { HorrorEvent } from '../types'

export const event: HorrorEvent = {
  id: 'countdown-holds-zero',
  phase: 'UNEASE',
  intensity: 'both',
  sudden: false,
  describe: 'The shot 3 countdown shows 3, 2, 1, 0 and holds the 0 one beat longer before the shutter.',
  run: () => [
    {
      delayMs: 1000,
      source: 'countdown-holds-zero',
      kind: 'ui',
      op: 'countdown',
      values: [3, 2, 1, 0],
      stepMs: 1000,
      holdLastMs: 1000 + HOLD_ZERO_EXTRA_MS,
    },
  ],
}
