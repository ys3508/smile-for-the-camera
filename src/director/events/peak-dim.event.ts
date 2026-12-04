import { FADE_MS } from '../timeline'
import type { HorrorEvent } from '../types'

export const event: HorrorEvent = {
  id: 'peak-dim',
  phase: 'TAKEN',
  intensity: 'gentle',
  sudden: false,
  describe: 'The screen dims to half brightness over 200 ms with no sound (Gentle only).',
  run: () => [
    { delayMs: 0, source: 'peak-dim', kind: 'ui', op: 'fade', level: 0.5, ms: FADE_MS, holdUntil: 'shot' },
  ],
}
