import { useEffect, useState } from 'react'
import { createBooth } from '../booth/index.ts'
import type { Booth } from '../booth/index.ts'
import type { SessionChoice } from './SessionSetup.tsx'
import { CustomizeScreen } from './CustomizeScreen.tsx'
import { ReviewScreen } from './ReviewScreen.tsx'
import { useBooth, useBoothState } from './useBooth.ts'

export function OtherUploadFlow({ choice, onBack, makeBooth = createBooth }: { choice: SessionChoice; onBack: () => void; makeBooth?: () => Booth }) {
  const booth = useBooth(makeBooth, 0, true, false)
  const state = useBoothState(booth)
  const [stage, setStage] = useState<'loading' | 'review' | 'customize'>('loading')
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!booth || !choice.files) return
    let cancelled = false
    booth.setFilter('filter:vintage-expired-film')
    Promise.all(choice.files.map((file) => createImageBitmap(file))).then((images) => {
      if (cancelled) return images.forEach((image) => image.close?.())
      booth.loadPhotos(images)
      setStage('review')
    }).catch(() => !cancelled && setError('These photos could not be decoded. Please choose four different files.'))
    return () => { cancelled = true }
  }, [booth, choice.files])
  if (!booth || stage === 'loading') return <main className="stage"><p role={error ? 'alert' : 'status'}>{error ?? 'Opening your four photos…'}</p>{error && <button type="button" onClick={onBack}>Back</button>}</main>
  if (stage === 'customize') return <CustomizeScreen booth={booth} state={state} initialLayout={choice.layout} world="other" onBack={() => setStage('review')} onAgain={onBack} onHome={onBack} />
  return <ReviewScreen booth={booth} state={state} layout={choice.layout} source="upload" onRetake={() => {}} onRetakeAll={onBack} onCustomize={() => setStage('customize')} onHome={onBack} />
}
