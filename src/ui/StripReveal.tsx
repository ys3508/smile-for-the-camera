import { useEffect, useState } from 'react'
import type { Booth } from '../booth/index.ts'

export const STRIP_FILENAME = 'smile-for-the-camera.png'

export interface StripRevealProps {
  booth: Booth
  onRetake: () => void
}

/** Builds the PNG strip, slides it out of a slot, and offers Save and Retake. Nothing is stored. */
export function StripReveal({ booth, onRetake }: StripRevealProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let made: string | null = null
    let cancelled = false
    booth
      .buildStrip()
      .then((blob) => {
        if (cancelled) return
        made = URL.createObjectURL(blob)
        setUrl(made)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [booth])

  return (
    <section className="reveal" aria-label="Your strip">
      <div className="reveal-slot" aria-hidden="true" />
      {url && (
        <div className="reveal-window">
          <img className="strip" src={url} alt="Your four-photo strip" />
        </div>
      )}
      {failed && <p role="alert">Sorry, the strip could not be made. You can retake the photos.</p>}
      <div className="row">
        {url && (
          <a className="button primary" href={url} download={STRIP_FILENAME}>
            Save PNG
          </a>
        )}
        <button type="button" onClick={onRetake}>
          Retake
        </button>
      </div>
    </section>
  )
}
