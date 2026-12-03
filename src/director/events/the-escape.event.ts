import { BLOB_STEPS } from '../timeline'
import type { Effect, HorrorEvent } from '../types'
export const event: HorrorEvent = {
  id: 'the-escape',
  phase: 'BREACH',
  intensity: 'both',
  sudden: false,
  describe: 'Thumbnail 3 turns clean while print 3 keeps the shade, and a sooty blob steps from the tray toward the preview with a knock per step.',
  run: (ctx) => {
    const entering = ctx.trigger === 'enter'
    const step = Math.min(BLOB_STEPS, entering ? 1 : ctx.state.blob.step + 1)
    const effects: Effect[] = []
    if (entering) {
      effects.push({
        delayMs: 0,
        source: 'the-escape',
        kind: 'booth',
        op: 'setThumbnail',
        index: 2,
        image: { clean: true },
      })
    }
    effects.push(
      { delayMs: 0, source: 'the-escape', kind: 'ui', op: 'blob', step, of: BLOB_STEPS },
      { delayMs: 0, source: 'the-escape', kind: 'audio', sound: 'knock', volume: 0.2 },
    )
    return effects
  },
}
