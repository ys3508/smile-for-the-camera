import { Bow, Heart, Star } from './Stickers.tsx'
import { Window } from './Window.tsx'

export interface LandingProps {
  onSweet: () => void
  onOther: () => void
}

export function Landing({ onSweet, onOther }: LandingProps) {
  return (
    <main className="stage screen-landing">
      <div className="landing-bitter" aria-hidden="true" />
      <div className="device-scene landing-scene">
        <Window
          variant="device"
          title="smile-for-the-camera.exe"
          className="app-window landing-window"
          deviceControls={
            <>
              <button type="button" className="device-round choose-sweet" aria-label="The Sweet Side" onClick={onSweet}>
                ♡
              </button>
              <button type="button" className="device-round choose-other" aria-label="The Other Side" onClick={onOther}>
                ◇
              </button>
            </>
          }
        >
          <p className="caps">A LITTLE PHOTO STUDIO</p>
          <div className="logo-wrap">
            <h1 className="logo" data-text="Smile for the Camera">
              Smile for the Camera
            </h1>
            <Heart className="logo-heart pink" />
          </div>

          <div className="polaroids album-choices">
            <div className="polaroid album-tile sweet tilt-l">
              <span className="polaroid-photo" />
              <span className="polaroid-title">The Sweet Side</span>
              <span className="polaroid-caption">♡ enter the studio ♡</span>
            </div>
            <div className="polaroid album-tile other other-void-tile tilt-r">
              <span className="polaroid-photo other-void" />
              <span className="polaroid-title">The Other Side</span>
              <span className="polaroid-caption">enter if you dare...</span>
              <span className="other-sticker-frame" aria-hidden="true">
                <Heart className="void-sticker vs-1" />
                <Star className="void-sticker vs-2" />
                <Bow className="void-sticker vs-3" />
                <Heart className="void-sticker vs-4" />
                <Star className="void-sticker vs-5" />
                <Bow className="void-sticker vs-6" />
                <Heart className="void-sticker vs-7" />
                <Star className="void-sticker vs-8" />
              </span>
              <span className="other-tracking-box" aria-hidden="true">
                <small>you?</small>
              </span>
              <div className="old-web-lines">
                <span>CLICK to enter</span>
                <span>CLICK to stay</span>
                <span>CLICK to smile</span>
              </div>
            </div>
          </div>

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
    </main>
  )
}
