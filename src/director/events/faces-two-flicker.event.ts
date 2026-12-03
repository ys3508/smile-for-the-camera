import { FLICKER_MS, SHOT3_ZERO_OFFSET_MS } from '../timeline'
import type { HorrorEvent } from '../types'

export const event: HorrorEvent = {
  id: 'faces-two-flicker',
  phase: 'UNEASE',
  intensity: 'both',
  sudden: false,
  describe: 'The chip reads "faces: 2" for 400 ms at the shot 3 zero, then goes back to "faces: 1".',
  run: () => [
    { delayMs: SHOT3_ZERO_OFFSET_MS, source: 'faces-two-flicker', kind: 'ui', op: 'chip', text: 'faces: 2' },
    {
      delayMs: SHOT3_ZERO_OFFSET_MS + FLICKER_MS,
      source: 'faces-two-flicker',
      kind: 'ui',
      op: 'chip',
      text: 'faces: 1',
    },
  ],
}
