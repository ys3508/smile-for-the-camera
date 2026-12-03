import { useState } from 'react'
import type { Intensity } from '../director/index.ts'
import { Window } from './Window.tsx'

export interface ConsentCardProps {
  /** The notice lines the Director sent. */
  lines: readonly string[]
  /** Preselected intensity from the Director (Gentle). */
  intensity: Intensity
  onIntensity: (intensity: Intensity) => void
  onStart: () => void
  onExit: () => void
}

const OPTIONS: ReadonlyArray<{ id: Intensity; label: string; note: string }> = [
  { id: 'gentle', label: 'Gentle', note: 'quiet, no sudden blackout' },
  { id: 'full', label: 'Full', note: 'louder, with one sudden moment' },
]

/** A plain in-page notice before the Other Side begins. It is never a browser or OS dialog. */
export function ConsentCard({ lines, intensity, onIntensity, onStart, onExit }: ConsentCardProps) {
  const [chosen, setChosen] = useState<Intensity>(intensity)
  const pick = (id: Intensity) => {
    setChosen(id)
    onIntensity(id)
  }
  return (
    <main className="stage" aria-labelledby="consent-title">
      <Window
        title="before-you-enter.txt"
        className="app-window consent-window"
        headingLevel={1}
        actions={
          <button type="button" className="mini-btn" onClick={onExit}>
            Exit
          </button>
        }
      >
        <h2 id="consent-title" className="t-display">
          Before you go in
        </h2>
        <ul className="consent-lines" aria-label="What to expect">
          {lines.map((line) => (
            <li key={line} className="note">
              {line}
            </li>
          ))}
        </ul>
        <div role="radiogroup" aria-label="Intensity" className="consent-toggle">
          {OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={chosen === o.id}
              className={chosen === o.id ? 'selected' : ''}
              onClick={() => pick(o.id)}
            >
              {o.label}
              <small> {o.note}</small>
            </button>
          ))}
        </div>
        <div className="row">
          <button type="button" className="primary" onClick={onStart}>
            Start
          </button>
        </div>
      </Window>
    </main>
  )
}
