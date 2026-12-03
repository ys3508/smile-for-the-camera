import { useEffect, useRef, useState } from 'react'
import type { Booth, Img } from '../booth/index.ts'
import type { Input } from '../director/index.ts'
import type { OtherView } from './otherView.ts'
import { STRIP_FILENAME } from './ResultScreen.tsx'
import { Window } from './Window.tsx'

export interface ReceiptScreenProps {
  booth: Booth | null
  view: OtherView
  dispatch: (input: Input) => void
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

function ReceiptImage({ image }: { image: Img }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    c.width = image.width
    c.height = image.height
    ctx.drawImage(image, 0, 0)
  }, [image])
  return <canvas ref={ref} className="receipt-image" role="img" aria-label="Receipt" />
}

/** The developed strip slides out top to bottom (clip-path from the printer progress), then the receipt. */
export function ReceiptScreen({ booth, view, dispatch }: ReceiptScreenProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [progress, setProgress] = useState(booth?.printer.progress ?? 0)
  const fed = useRef(false)

  useEffect(() => {
    if (!booth) return
    return booth.printer.onChange(setProgress)
  }, [booth])

  useEffect(() => {
    if (!view.strip) return
    const made = URL.createObjectURL(view.strip)
    // oxlint-disable-next-line react/set-state-in-effect
    setUrl(made)
    return () => URL.revokeObjectURL(made)
  }, [view.strip])

  useEffect(() => {
    if (!booth || !url || fed.current) return
    fed.current = true
    booth.printer.reset()
    if (prefersReducedMotion()) booth.printer.finish()
    else
      booth.printer.feed().catch(() => {
        /* interrupted by leaving the screen */
      })
  }, [booth, url])

  const shown = Math.max(0, Math.min(1, progress))

  return (
    <main className="stage">
      <Window
        title="print-studio.exe"
        headingLevel={1}
        className="app-window result-window"
        actions={
          <button type="button" className="mini-btn" onClick={() => dispatch({ type: 'exit' })}>
            Exit
          </button>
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
                  alt="Your strip"
                  style={{ clipPath: `inset(0 0 ${(1 - shown) * 100}% 0)` }}
                />
              )}
            </div>
          </div>
          <div className="result-panel">
            {view.receipt && <ReceiptImage image={view.receipt} />}
            {view.receiptButtons && (
              <div className="result-buttons">
                {url ? (
                  <a className="button primary" href={url} download={STRIP_FILENAME}>
                    Save strip
                  </a>
                ) : (
                  <button type="button" className="primary" disabled>
                    Save strip
                  </button>
                )}
                <button type="button" onClick={() => dispatch({ type: 'exit' })}>
                  Back to the sweet side
                </button>
              </div>
            )}
          </div>
        </div>
      </Window>
    </main>
  )
}
