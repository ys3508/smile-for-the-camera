import { Bat, Bow, Heart, Star, Wings } from './Stickers.tsx'
import { AddressBar } from './Window.tsx'

export interface LandingProps {
  onSweet: () => void
}

export function Landing({ onSweet }: LandingProps) {
  return (
    <main className="desk landing">
      <AddressBar path="" />
      <div className="logo-wrap">
        <Wings className="s-wings" />
        <Star className="s-star-a" />
        <Heart className="s-heart-a" />
        <Bat className="s-bat-a" />
        <h1 className="t-outline logo">Smile for the Camera</h1>
        <p className="kaomoji">(｡•ᴗ•｡) pick a side</p>
      </div>
      <div className="entries">
        <button type="button" className="entry primary tilt-l" onClick={onSweet}>
          <span className="entry-bar">sweet.exe</span>
          <span className="entry-body">
            <span className="entry-title">The Sweet Side</span>
            <small>Four shots, one strip</small>
            <span className="old-link">CLICK to enter</span>
          </span>
          <Bow className="s-bow-a" />
        </button>
        {/* Stays focusable so its state can be read, but does nothing. A later spec wires it up. */}
        <button type="button" className="entry tilt-r" aria-disabled="true" onClick={(e) => e.preventDefault()}>
          <span className="entry-bar">other.exe</span>
          <span className="entry-body">
            <span className="entry-title">The Other Side</span>
            <small>coming soon</small>
          </span>
        </button>
      </div>
    </main>
  )
}
