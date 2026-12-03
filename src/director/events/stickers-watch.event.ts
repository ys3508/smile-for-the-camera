import type { HorrorEvent } from '../types'
export const event: HorrorEvent = {
  id: 'stickers-watch',
  phase: 'BREACH',
  intensity: 'both',
  sudden: false,
  describe: 'The eye stickers on the booth turn toward the blob.',
  run: () => [{ delayMs: 0, source: 'stickers-watch', kind: 'ui', op: 'eyes', target: 'blob' }],
}
