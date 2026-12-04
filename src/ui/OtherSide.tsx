import { useEffect } from 'react'
import { ConsentCard } from './ConsentCard.tsx'
import { OtherBooth } from './OtherBooth.tsx'
import { ReceiptScreen } from './ReceiptScreen.tsx'
import { useDirector } from './useDirector.ts'
import type { MakeBooth } from './useDirector.ts'
import type { PhotoLayout } from '../booth/index.ts'

export interface OtherSideProps {
  /** Called when the Director navigates back to the Sweet Side after exit. */
  onNavigate: (to: 'sweet') => void
  makeBooth?: MakeBooth
  layout?: PhotoLayout
}

/** Picks the screen from the Director's phase. It holds wiring only and no story logic. */
export function OtherSide({ onNavigate, makeBooth, layout = 'strip' }: OtherSideProps) {
  const { view, state, booth, dispatch, beforeShutter } = useDirector(makeBooth, onNavigate)

  // The Director starts in IDLE. Entering is the first input.
  useEffect(() => {
    dispatch({ type: 'enter' })
  }, [dispatch])

  // Esc exits at any time.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch({ type: 'exit' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dispatch])

  if (state.phase === 'CONSENT') {
    return (
      <ConsentCard
        lines={view.consentLines}
        intensity={view.consentIntensity}
        onIntensity={(intensity) => dispatch({ type: 'setIntensity', intensity })}
        onStart={() => dispatch({ type: 'start' })}
        onExit={() => dispatch({ type: 'exit' })}
      />
    )
  }

  if (!booth) return null

  if (state.phase === 'DEVELOP' || state.phase === 'RECEIPT') {
    return <ReceiptScreen booth={booth} view={view} dispatch={dispatch} />
  }

  return <OtherBooth booth={booth} view={view} dispatch={dispatch} beforeShutter={beforeShutter} layout={layout} />
}
