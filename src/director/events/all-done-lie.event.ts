import type { Effect, HorrorEvent } from '../types'
const PROGRESS = [0, 0.3, 0.6, 0.9] as const
const PROGRESS_STEP_MS = 2000
export const event: HorrorEvent = {
  id: 'all-done-lie',
  phase: 'BREACH',
  intensity: 'both',
  sudden: false,
  describe: 'The booth claims "All done! Printing your strip..." with a rising progress bar and a detuned jingle. Text only.',
  run: () => {
    const effects: Effect[] = [
      {
        delayMs: 0,
        source: 'all-done-lie',
        kind: 'ui',
        op: 'prompt',
        text: 'All done! Printing your strip...',
        fiction: true,
      },
    ]
    PROGRESS.forEach((value, i) => {
      effects.push({
        delayMs: i * PROGRESS_STEP_MS,
        source: 'all-done-lie',
        kind: 'ui',
        op: 'progress',
        value,
      })
    })
    effects.push({ delayMs: 0, source: 'all-done-lie', kind: 'audio', sound: 'jingle-detuned', volume: 0.2 })
    return effects
  },
}
