import { FADE_MS, SILENCE_MS } from '../timeline'
import type { HorrorEvent } from '../types'

/** Delay of the capture after the peak starts: after the blackout and its silence in Full, 1000 ms in Gentle. */
export const captureDelayMs = (intensity: 'gentle' | 'full'): number =>
  intensity === 'full' ? FADE_MS + SILENCE_MS : SILENCE_MS

export const event: HorrorEvent = {
  id: 'auto-fourth-shot',
  phase: 'TAKEN',
  intensity: 'both',
  sudden: false,
  describe: 'The booth takes shot 4 by itself, with no shutter sound, 1200 ms after the peak in Full and 1000 ms in Gentle.',
  run: (ctx) => [
    {
      delayMs: captureDelayMs(ctx.intensity),
      source: 'auto-fourth-shot',
      kind: 'booth',
      op: 'capture',
      shot: 4,
      silent: true,
    },
  ],
}
