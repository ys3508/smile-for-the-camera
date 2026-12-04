import { useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { Booth, BoothState } from '../booth/index.ts'
import { cellRect, STRIP_H } from '../booth/strip.ts'
import { FramePicker } from './FramePicker.tsx'
import { AngelWings, Heart, PearlChain, Star } from './Stickers.tsx'
import { FilterPicker } from './Toolbar.tsx'
import { Tray } from './Tray.tsx'
import { Window } from './Window.tsx'

export const STRIP_FILENAME = 'smile-for-the-camera.png'

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

function stripPhotoAt(e: ReactMouseEvent<HTMLImageElement>): number | null {
  const bounds = e.currentTarget.getBoundingClientRect()
  if (!bounds.height) return null
  const y = ((e.clientY - bounds.top) / bounds.height) * STRIP_H
  for (let i = 0; i < 4; i++) {
    const cell = cellRect(i)
    if (y >= cell.y && y <= cell.y + cell.h) return i
  }
  return null
}

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
  )
}

export interface ResultScreenProps {
  booth: Booth
  state: BoothState
  onRetake: (index: number) => void
  onTakeAnother: () => void
  onHome: () => void
}

export function ResultScreen({ booth, state, onRetake, onTakeAnother, onHome }: ResultScreenProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [progress, setProgress] = useState(booth.printer.progress)
  const [styling, setStyling] = useState(false)
  const [retakeIndex, setRetakeIndex] = useState<number | null>(null)
  const printed = useRef(false)
  const saveLink = useRef<HTMLAnchorElement>(null)

  useEffect(() => booth.printer.onChange(setProgress), [booth])

  useEffect(() => {
    const save = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 's' || e.altKey || e.ctrlKey || e.metaKey || isEditable(e.target)) return
      if (!saveLink.current) return
      e.preventDefault()
      saveLink.current.click()
    }
    window.addEventListener('keydown', save)
    return () => window.removeEventListener('keydown', save)
  }, [])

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
  }, [booth, state.frame, state.filter, state.filterAmount])

  const useStrip = (e: ReactMouseEvent<HTMLImageElement>) => {
    if (progress < 1) {
      booth.printer.finish()
      return
    }
    const index = stripPhotoAt(e)
    if (index !== null) setRetakeIndex(index)
  }

  return (
    <main className="stage screen-result">
      <div className="device-scene result-scene">
        <Window
          variant="device"
          title="print-studio.exe"
          className="app-window result-window"
          deviceControls={
            <>
              {url ? (
                <a
                  ref={saveLink}
                  className="device-round device-save"
                  href={url}
                  download={STRIP_FILENAME}
                  aria-label="Save Photo Strip"
                  aria-keyshortcuts="S"
                >
                  Save
                </a>
              ) : (
                <button type="button" className="device-round device-save" disabled aria-label="Save Photo Strip">
                  Save
                </button>
              )}
              <button
                type="button"
                className="device-round device-again"
                aria-label="Take Another"
                onClick={onTakeAnother}
              >
                Again
              </button>
            </>
          }
        >
          <div className="result-grid">
            <div className="print-slot" aria-label="Print slot">
              <div className="slot-bar" aria-hidden="true" />
              <div className="print-window">
                {url && (
                  <img
                    className="print-strip"
                    src={url}
                    alt="Your four-photo strip"
                    role="button"
                    tabIndex={0}
                    aria-label="Your four-photo strip. Click a photo to retake it."
                    onClick={useStrip}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && progress < 1) {
                        e.preventDefault()
                        booth.printer.finish()
                      }
                    }}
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
                <button type="button" aria-expanded={styling} onClick={() => setStyling((v) => !v)}>
                  Change Frame
                </button>
                <button type="button" onClick={onHome}>
                  Back to Home
                </button>
                {retakeIndex !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      booth.printer.finish()
                      onRetake(retakeIndex)
                    }}
                  >
                    retake this one
                  </button>
                )}
              </div>
              <div className="result-thumbnails">
                <Tray
                  shots={state.shots}
                  filter={state.filter}
                  amount={state.filterAmount}
                  label="Choose a photo to retake"
                  selectedIndex={retakeIndex}
                  onSelect={setRetakeIndex}
                />
              </div>
              {styling && (
                <div className="restyle" role="group" aria-label="Change frame and filter">
                  <span className="toolbar-label">Frames:</span>
                  <FramePicker value={state.frame} onChange={(id) => booth.setFrame(id)} />
                  <span className="toolbar-label">Filter:</span>
                  <FilterPicker
                    value={state.filter}
                    amount={state.filterAmount}
                    onChange={(id) => booth.setFilter(id)}
                    onAmount={(amount) => booth.setFilterAmount(amount)}
                    side="sweet"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="device-cluster cluster-top-right">
            <AngelWings className="cluster-wings" />
            <Heart className="cluster-heart pink" />
            <Star className="cluster-star" />
            <PearlChain className="cluster-pearls" />
          </div>
        </Window>
      </div>
    </main>
  )
}
