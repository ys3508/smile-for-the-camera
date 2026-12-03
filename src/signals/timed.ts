import type { SignalName, Signals } from './types'

/** Fallback with no sensor. Values stay at rest and no listener is ever called. */
export function createTimedSignals(): Signals {
  const listeners = new Set<(name: SignalName, value: boolean) => void>()
  return {
    smile: 0,
    blink: false,
    facePresent: false,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    start() {},
    stop() {},
  }
}
