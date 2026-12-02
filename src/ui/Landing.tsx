export interface LandingProps {
  onSweet: () => void
}

export function Landing({ onSweet }: LandingProps) {
  return (
    <main className="screen">
      <h1>Smile for the Camera</h1>
      <p>Pick a side.</p>
      <div className="entries">
        <button type="button" className="entry primary" onClick={onSweet}>
          <span>The Sweet Side</span>
          <small>Four shots, one strip</small>
        </button>
        {/* Stays focusable so its state can be read, but does nothing. A later spec wires it up. */}
        <button type="button" className="entry" aria-disabled="true" onClick={(e) => e.preventDefault()}>
          <span>The Other Side</span>
          <small>coming soon</small>
        </button>
      </div>
    </main>
  )
}
