import { useRef, useState } from 'react'
import type { Booth, BoothState, PhotoLayout } from '../booth/index.ts'
import { BackButton } from './BackButton.tsx'
import { Tray } from './Tray.tsx'
import { Window } from './Window.tsx'

export function ReviewScreen({
  booth,
  state,
  layout,
  source,
  onRetake,
  onRetakeAll,
  onCustomize,
  onHome,
  homeLabel = 'Home',
  original = false,
}: {
  booth: Booth
  state: BoothState
  layout: PhotoLayout
  source: 'camera' | 'upload'
  onRetake: (index: number) => void
  onRetakeAll: () => void
  onCustomize: () => void
  onHome: () => void
  /** Names where onHome goes, for the Back control. */
  homeLabel?: string
  original?: boolean
}) {
  const [selected, setSelected] = useState(0)
  const replace = useRef<HTMLInputElement>(null)
  const move = (direction: -1 | 1) => {
    const target = selected + direction
    if (target < 0 || target > 3) return
    booth.reorderPhotos(selected, target)
    setSelected(target)
  }
  return (
    <main className="stage review-stage">
      <Window variant="device" title="review your photos.exe" headingLevel={1} className="app-window review-window">
        <div className="review-content">
          <header><p className="eyebrow">Step 4 of 6</p><h1>Keep these four?</h1><p>Nothing is final yet. Pick one photo to replace, change the order, or start over.</p></header>
          <div className="review-layout" data-layout={layout}>
            <Tray shots={state.shots} filter={original ? 'none' : state.filter} amount={state.filterAmount} onSelect={setSelected} selectedIndex={selected} label="Review four photos" layout={layout} />
            <aside className="review-tools">
              <p><strong>Photo {selected + 1}</strong> selected</p>
              <div className="order-buttons">
                <button type="button" disabled={selected === 0} onClick={() => move(-1)}>← Earlier</button>
                <button type="button" disabled={selected === 3} onClick={() => move(1)}>Later →</button>
              </div>
              {source === 'camera' ? (
                <button type="button" onClick={() => onRetake(selected)}>Retake this photo</button>
              ) : (
                <>
                  <input
                    ref={replace}
                    hidden
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (event) => {
                      const file = event.currentTarget.files?.[0]
                      if (!file) return
                      booth.replacePhoto(selected, await createImageBitmap(file))
                      event.currentTarget.value = ''
                    }}
                  />
                  <button type="button" onClick={() => replace.current?.click()}>Replace this photo</button>
                </>
              )}
              <button type="button" onClick={onRetakeAll}>{source === 'camera' ? 'Retake all four' : 'Choose four different photos'}</button>
            </aside>
          </div>
          <div className="review-actions"><BackButton label={homeLabel} onClick={onHome} /><button type="button" className="primary" onClick={onCustomize}>Customize my photos</button></div>
        </div>
      </Window>
    </main>
  )
}
