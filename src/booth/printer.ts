import type { Synth } from '../audio/synth.ts'

export const PRINT_STEPS = 12
export const PRINT_STEP_MS = 110

/**
 * The strip printer. The strip feeds out in small steps, with a quiet mechanical click every sixth step.
 * It is part of the public booth API, so another module can trigger extra feeds later.
 */
export interface Printer {
  /** How much of the strip is out of the slot, 0 to 1. */
  readonly progress: number
  /** Feed `steps` steps (default: a full strip). Calls are serialised. Rejects with AbortError after end(). */
  feed(steps?: number): Promise<void>
  /** Jump to a fully fed strip without sound or delay, cancelling queued feeds. */
  finish(): void
  /** Pull the strip back into the slot, cancelling queued feeds. */
  reset(): void
  onChange(listener: (progress: number) => void): () => void
  /** Fires on every step, also steps beyond a full strip. The argument is the total number of steps so far. */
  onFeed(listener: (step: number) => void): () => void
}

export interface PrinterDeps {
  synth: Pick<Synth, 'printerStep'>
  sleep: (ms: number, signal: AbortSignal) => Promise<void>
  signal: () => AbortSignal
  steps?: number
  stepMs?: number
}

export function createPrinter(deps: PrinterDeps): Printer {
  const total = deps.steps ?? PRINT_STEPS
  const stepMs = deps.stepMs ?? PRINT_STEP_MS
  let fed = 0
  let progress = 0
  let generation = 0
  let queue: Promise<void> = Promise.resolve()
  const changeListeners = new Set<(p: number) => void>()
  const feedListeners = new Set<(n: number) => void>()

  const setProgress = (p: number) => {
    if (p === progress) return
    progress = p
    for (const l of [...changeListeners]) l(progress)
  }

  async function run(steps: number, runGeneration: number) {
    for (let i = 0; i < steps; i++) {
      if (runGeneration !== generation) return
      const signal = deps.signal()
      if (signal.aborted) throw new DOMException('Booth ended', 'AbortError')
      fed++
      if (fed % 6 === 0) deps.synth.printerStep(0.5)
      setProgress(Math.min(1, fed / total))
      for (const l of [...feedListeners]) l(fed)
      await deps.sleep(stepMs, signal)
    }
  }

  return {
    get progress() {
      return progress
    },
    feed(steps = total) {
      const n = Math.max(0, Math.floor(steps))
      const runGeneration = generation
      const next = queue.then(() => run(n, runGeneration))
      // keep the chain alive after a failure, so a later feed can still run
      queue = next.catch(() => {})
      return next
    },
    finish() {
      generation++
      fed = Math.max(fed, total)
      setProgress(1)
    },
    reset() {
      generation++
      fed = 0
      setProgress(0)
    },
    onChange(l) {
      changeListeners.add(l)
      return () => void changeListeners.delete(l)
    },
    onFeed(l) {
      feedListeners.add(l)
      return () => void feedListeners.delete(l)
    },
  }
}
