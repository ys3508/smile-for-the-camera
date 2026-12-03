import type { HorrorEvent } from '../types'

export const event: HorrorEvent = {
  id: 'kaomoji-mood',
  phase: ['UNEASE', 'BREACH'],
  intensity: 'both',
  sudden: false,
  describe: 'The kaomoji changes to (o_o) in UNEASE and to ( . . ) in BREACH.',
  run: (ctx) => [
    {
      delayMs: 0,
      source: 'kaomoji-mood',
      kind: 'ui',
      op: 'kaomoji',
      text: ctx.beat === '0:38' ? '(o_o)' : '( . . )',
    },
  ],
}
