import type { Effect, HorrorEvent } from '../types'

const STEP_MS = 1500

export const event: HorrorEvent = {
  id: 'thumbnail-reveal',
  phase: 'UNEASE',
  intensity: 'both',
  sudden: false,
  describe: 'Shades of depth 1, 2 and 3 appear one at a time on thumbnails and prints 1 to 3, each with a soft tick.',
  run: () => {
    const effects: Effect[] = []
    const indices = [0, 1, 2] as const
    for (const index of indices) {
      const delayMs = index * STEP_MS
      const depth = (index + 1) as 1 | 2 | 3
      effects.push(
        { delayMs, source: 'thumbnail-reveal', kind: 'booth', op: 'setThumbnail', index, image: { shade: depth } },
        { delayMs, source: 'thumbnail-reveal', kind: 'booth', op: 'setPrint', index, image: { shade: depth } },
        { delayMs, source: 'thumbnail-reveal', kind: 'audio', sound: 'tick', volume: 0.1 },
      )
    }
    return effects
  },
}
