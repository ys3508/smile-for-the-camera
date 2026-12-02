import { useEffect, useRef, useState } from 'react'
import type { Booth, BoothState } from '../booth/index.ts'
import { FramePicker } from './FramePicker.tsx'
import { FilterPicker } from './Toolbar.tsx'
import { Bow, Heart, PinkPumpkin, SheetGhost, Star } from './Stickers.tsx'
import { Window } from './Window.tsx'

export const STRIP_FILENAME = 'smile-for-the-camera.png'

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

export interface ResultScreenProps {
  booth: Booth
  state: BoothState
  onTakeAnother: () => void
  onHome: () => void
}

/**
 * print-studio.exe: the strip feeds out of the print slot, with a mechanical sound per step.
 * Change Frame re-composes the strip from the same four shots, without retaking. The tray is not shown here.
 */
export function ResultScreen({ booth, state, onTakeAnother, onHome }: ResultScreenProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [progress, setProgress] = useState(booth.printer.progress)
  const [styling, setStyling] = useState(false)
  const printed = useRef(false)

  useEffect(() => booth.printer.onChange(setProgress), [booth])

  // Compose the strip, and again whenever the frame or filter changes.
  useEffect(() => {
    let made: string | null = null
    let cancelled = false
    booth
      .buildStrip()
      .then((blob) => {
        if (cancelled) return
        made = URL.createObjectURL(blob)
        setUrl(made)
        setFailed(false)
        if (!printed.current) {
          printed.current = true
          booth.printer.reset()
          if (prefersReducedMotion()) booth.printer.finish()
          else
            booth.printer.feed().catch(() => {
              /* interrupted by leaving the screen */
            })
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [booth, state.frame, state.filter])

  return (
    <main className="stage">
      <Window title="print-studio.exe" className="app-window result-window">
        <div className="result-grid">
          <div className="print-slot" aria-label="Print slot">
            <div className="slot-bar" aria-hidden="true" />
            <div className="print-window">
              {url && (
                <img
                  className="print-strip"
                  src={url}
                  alt="Your four-photo strip"
                  style={{ transform: `translateY(${(progress - 1) * 100}%)` }}
                />
              )}
            </div>
          </div>

          <div className="result-panel">
            <h1 className="headline">You&apos;re picture perfect!</h1>
            <p className="subline">Your little memory is ready.</p>
            {failed && <p role="alert">Sorry, the strip could not be made. You can take another.</p>}
            <div className="result-buttons">
              {url ? (
                <a className="button primary" href={url} download={STRIP_FILENAME}>
                  Save Photo Strip
                </a>
              ) : (
                <button type="button" className="primary" disabled>
                  Save Photo Strip
                </button>
              )}
              <button type="button" aria-expanded={styling} onClick={() => setStyling((v) => !v)}>
                Change Frame
              </button>
              <button type="button" onClick={onTakeAnother}>
                Take Another
              </button>
              <button type="button" onClick={onHome}>
                Back to Home
              </button>
            </div>
            {styling && (
              <div className="restyle" role="group" aria-label="Change frame and filter">
                <span className="toolbar-label">Frames:</span>
                <FramePicker value={state.frame} onChange={(id) => booth.setFrame(id)} />
                <span className="toolbar-label">Filter:</span>
                <FilterPicker value={state.filter} onChange={(id) => booth.setFilter(id)} />
              </div>
            )}
          </div>
        </div>
        <Bow className="s-bow-b" />
        <Heart className="s-heart-b" />
        <Star className="s-star-b" />
        <SheetGhost className="s-ghost-b" />
        <PinkPumpkin className="s-pumpkin-b" />
      </Window>
    </main>
  )
}
