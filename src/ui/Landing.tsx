import { useState } from 'react'
import { Bat, Blossom, Bow, Bubble, Butterfly, CameraArt, DoorArt, Heart, LaceStrip, PixelCat, Star, Tape, Wings } from './Stickers.tsx'
import { Window } from './Window.tsx'

export interface LandingProps {
  onSweet: () => void
}

/** The one large application window: caps line, logo with wings, two polaroid entries, footer, corner stickers. */
export function Landing({ onSweet }: LandingProps) {
  const [locked, setLocked] = useState(false)
  return (
    <main className="stage">
      <Window title="smile-for-the-camera.exe" className="app-window landing-window">
        <p className="caps">A LITTLE PHOTO STUDIO</p>

        <div className="logo-wrap">
          <Wings className="s-wings" />
          <h1 className="logo" data-text="Smile for the Camera">
            Smile for the Camera
          </h1>
          <Heart className="logo-heart pink" />
          <Star className="s-letter-a" />
          <Star className="s-letter-b" />
          <Star className="s-letter-c" />
        </div>

        <div className="polaroids">
          <button type="button" className="polaroid sweet tilt-l" onClick={onSweet}>
            <Tape />
            <span className="polaroid-photo">
              <CameraArt />
            </span>
            <span className="polaroid-title">The Sweet Side</span>
            <span className="polaroid-caption">♡ enter the studio ♡</span>
            <Bow />
          </button>

          {/* Stays focusable so its state can be read. Until the director exists it only shows a note. */}
          <button
            type="button"
            className="polaroid other tilt-r"
            aria-disabled="true"
            aria-describedby="door-note"
            onClick={() => setLocked(true)}
          >
            <span className="polaroid-photo">
              <DoorArt />
            </span>
            <span className="polaroid-title">The Other Side</span>
            <span className="polaroid-caption">enter if you dare...</span>
          </button>
        </div>

        <div id="door-note" className="notepad-wrap" role="status">
          {locked && (
            <div className="notepad">
              <div className="notepad-bar">note.txt</div>
              <p>the door is still locked ( . . )</p>
            </div>
          )}
        </div>

        <footer className="landing-footer">
          <span>EST. 2003 · PRIVATE PHOTO STUDIO</span>
          <small>made with Kiro for Kiroween 2026</small>
        </footer>

        <div className="cluster c-tl">
          <LaceStrip className="k1" />
          <Bow className="k2" />
          <Heart className="k3 pink" />
        </div>
        <div className="cluster c-tr">
          <Butterfly className="k1" />
          <Star className="k2" />
          <Heart className="k3" />
        </div>
        <div className="cluster c-bl">
          <PixelCat className="k1" />
          <Bubble className="k3" />
          <Bow className="k2" />
        </div>
        <div className="cluster c-br">
          <Blossom className="k1" />
          <Butterfly className="k2" />
          <Bat className="k3" />
        </div>
      </Window>
    </main>
  )
}
