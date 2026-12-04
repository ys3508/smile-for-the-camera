import { useState } from 'react'
import { Window } from './Window.tsx'

export type LandingWorld = 'sweet' | 'other'

export interface LandingProps {
  onSolo: (world: LandingWorld) => void
  onTogether: () => void
}

export function Landing({ onSolo, onTogether }: LandingProps) {
  const [world, setWorld] = useState<LandingWorld>('sweet')
  const other = world === 'other'

  return (
    <main className={`stage screen-landing landing-world-${world}`} data-world={world}>
      <div className="landing-bitter" aria-hidden="true" />
      <div className="landing-shell">
        <header className="landing-identity">
          <p className="caps">A LITTLE PHOTO STUDIO</p>
          <div className="logo-wrap">
            <h1 className="logo" data-text="Smile for the Camera">
              Smile for the Camera
            </h1>
          </div>
          <p className="landing-world-status" aria-live="polite">
            {other ? 'THE OTHER SIDE IS WATCHING' : 'A SOFT PLACE TO KEEP A MOMENT'}
          </p>
        </header>

        <div className="device-scene landing-scene">
          <Window
            variant="device"
            title={other ? 'the-other-side.exe' : 'smile-for-the-camera.exe'}
            className="app-window landing-window"
            deviceControls={
              <div className="landing-device-accents" aria-hidden="true">
                <span className="device-round">♡</span>
                <span className="device-round">◇</span>
              </div>
            }
          >
            <section className="landing-choice-group world-choice-group" aria-labelledby="world-choice-title">
              <div className="landing-section-heading">
                <span>01</span>
                <h2 id="world-choice-title">Choose your world</h2>
                <small>pick a side — this won’t start the camera</small>
              </div>

              <div className="world-cards">
                <button
                  type="button"
                  className="polaroid world-card sweet tilt-l"
                  aria-pressed={!other}
                  onClick={() => setWorld('sweet')}
                >
                  <span className="polaroid-photo" aria-hidden="true" />
                  <span className="polaroid-title">The Sweet Side</span>
                  <span className="polaroid-caption">♡ soft, bright, yours ♡</span>
                  <span className="world-selected-mark">{!other ? 'SELECTED' : 'CHOOSE'}</span>
                </button>

                <button
                  type="button"
                  className="polaroid world-card other tilt-r"
                  aria-pressed={other}
                  onClick={() => setWorld('other')}
                >
                  <span className="polaroid-photo" aria-hidden="true" />
                  <span className="polaroid-title">The Other Side</span>
                  <span className="polaroid-caption">enter if you dare...</span>
                  <span className="world-selected-mark">{other ? 'SELECTED' : 'CHOOSE'}</span>
                </button>
              </div>
            </section>

            <section className="landing-choice-group play-choice-group" aria-labelledby="play-choice-title">
              <div className="landing-section-heading">
                <span>02</span>
                <h2 id="play-choice-title">Choose how to play</h2>
                <small>{other ? 'one experience is available here' : 'make a strip by yourself or with someone you love'}</small>
              </div>

              <div className="play-choices">
                <button type="button" className="play-choice" onClick={() => onSolo(world)}>
                  <span className="play-choice-icon" aria-hidden="true">◎</span>
                  <span>
                    <strong>Just Me</strong>
                    <small>{other ? 'enter the horror photo session' : 'take a classic four-photo strip'}</small>
                  </span>
                  <span className="play-arrow" aria-hidden="true">→</span>
                </button>

                <button
                  type="button"
                  className="play-choice together-play-choice"
                  disabled={other}
                  aria-describedby={other ? 'together-availability' : undefined}
                  onClick={onTogether}
                >
                  <span className="play-choice-icon" aria-hidden="true">♡</span>
                  <span>
                    <strong>Together, Apart</strong>
                    <small>{other ? 'available on The Sweet Side only' : 'invite someone to share a photo strip'}</small>
                  </span>
                  <span className="play-arrow" aria-hidden="true">{other ? 'LOCKED' : '→'}</span>
                </button>
              </div>
              {other && (
                <p id="together-availability" className="availability-note" role="status">
                  Together, Apart isn’t available in The Other Side yet. Choose The Sweet Side to send an invitation.
                </p>
              )}
            </section>

            <footer className="landing-footer">
              <span>EST. 2003 · PRIVATE PHOTO STUDIO</span>
              <small>made with Kiro for Kiroween 2026</small>
            </footer>
          </Window>

          <div className="mode-strip" aria-hidden="true">
            <img className="strip-image strip-sweet" src="/arts/sweet-photo.webp" alt="" />
            <img className="strip-image strip-bitter" src="/arts/bitter-photo.webp" alt="" />
          </div>
        </div>
      </div>
    </main>
  )
}
