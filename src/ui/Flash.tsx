import { useEffect, useRef, useState } from 'react'
import type { Booth } from '../booth/index.ts'
import { FADE_IN_MS, FADE_OUT_MS, FADE_PEAK } from '../booth/timing.ts'

/** Soft white fade: opacity in over FADE_IN_MS, out over FADE_OUT_MS, peak below 1. Never strobes. */
export function Flash({ booth }: { booth: Booth }) {
  const [phase, setPhase] = useState<'off' | 'in' | 'out'>('off')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    const off = booth.onFlash(() => {
      clearTimeout(timer.current)
      setPhase('in')
      timer.current = setTimeout(() => {
        setPhase('out')
        timer.current = setTimeout(() => setPhase('off'), FADE_OUT_MS)
      }, FADE_IN_MS)
    })
    return () => {
      off()
      clearTimeout(timer.current)
    }
  }, [booth])
  const style = {
    '--fade-peak': String(FADE_PEAK),
    '--fade-in': `${FADE_IN_MS}ms`,
    '--fade-out': `${FADE_OUT_MS}ms`,
  } as React.CSSProperties
  return <div className={`flash flash-${phase}`} style={style} aria-hidden="true" data-testid="flash" />
}
