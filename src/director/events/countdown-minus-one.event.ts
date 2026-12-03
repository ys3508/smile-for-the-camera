import { captureDelayMs } from './auto-fourth-shot.event'
import type { HorrorEvent } from '../types'

const LEAD_MS = 300

export const event: HorrorEvent = {
  id: 'countdown-minus-one',
  phase: 'TAKEN',
  intensity: 'both',
  sudden: false,
  describe: 'The countdown shows -1, 300 ms before the fourth capture.',
  run: (ctx) => [
    {
      delayMs: captureDelayMs(ctx.intensity) - LEAD_MS,
      source: 'countdown-minus-one',
      kind: 'ui',
      op: 'countdown',
      values: [-1],
      stepMs: 600,
      holdLastMs: 0,
    },
  ],
}
