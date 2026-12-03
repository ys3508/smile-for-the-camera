import type { HorrorEvent } from '../types'
// Unfreeze lands before the earliest auto-fourth-shot capture (1000 ms).
const UNFREEZE_DELAY_MS = 800
export const event: HorrorEvent = {
  id: 'mirror-freeze',
  phase: ['BREACH', 'TAKEN'],
  intensity: 'both',
  sudden: false,
  describe: 'The preview freezes on the smile from shot 3 at 1:06 and unfreezes just before shot 4.',
  run: (ctx) =>
    ctx.beat === '1:13'
      ? [{ delayMs: UNFREEZE_DELAY_MS, source: 'mirror-freeze', kind: 'compositor', op: 'unfreezeMirror' }]
      : [{ delayMs: 0, source: 'mirror-freeze', kind: 'compositor', op: 'freezeMirror' }],
}
