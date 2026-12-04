import { useEffect, useState, useSyncExternalStore } from 'react'
import { createBooth, initialState } from '../booth/index.ts'
import type { Booth, BoothState } from '../booth/index.ts'

export function useBoothState(booth: Booth | null): BoothState {
  return useSyncExternalStore(
    (cb) => (booth ? booth.onChange(cb) : () => {}),
    () => (booth ? booth.state : initialState),
  )
}

/** Creates one booth per mount (and per `session` change) and always ends it, which stops every camera track. */
export function useBooth(
  make: () => Booth = createBooth,
  session = 0,
  enabled = true,
  autoStart = true,
): Booth | null {
  const [booth, setBooth] = useState<Booth | null>(null)
  useEffect(() => {
    if (!enabled) return
    const b = make()
    // The booth must be created in the effect (not during render) so StrictMode's cleanup/re-run gets a fresh one.
    // oxlint-disable-next-line react/set-state-in-effect
    setBooth(b)
    if (autoStart) {
      b.start().catch(() => {
        /* the failure is shown through booth state */
      })
    }
    return () => b.end()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, enabled, autoStart])
  return booth
}
