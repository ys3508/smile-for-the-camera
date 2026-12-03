import type { HorrorEvent } from '../types'

export const event: HorrorEvent = {
  id: 'prompt-dont-move',
  phase: 'UNEASE',
  intensity: 'both',
  sudden: false,
  describe: 'The prompt changes to "don\'t move."',
  run: () => [{ delayMs: 0, source: 'prompt-dont-move', kind: 'ui', op: 'prompt', text: "don't move." }],
}
