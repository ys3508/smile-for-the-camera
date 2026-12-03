import { FADE_MS, SILENCE_MS } from '../timeline'
import type { HorrorEvent } from '../types'

export const event: HorrorEvent = {
  id: 'peak-blackout',
  phase: 'TAKEN',
  intensity: 'full',
  sudden: true,
  describe: 'The screen fades to black in 200 ms, then one second of total silence (Full only, the only sudden event).',
  run: () => [
    { delayMs: 0, source: 'peak-blackout', sudden: true, kind: 'ui', op: 'fade', level: 0, ms: FADE_MS, holdUntil: 'shot' },
    {
      delayMs: FADE_MS,
      source: 'peak-blackout',
      sudden: true,
      kind: 'audio',
      sound: 'silence',
      volume: 0,
      durationMs: SILENCE_MS,
    },
  ],
}
