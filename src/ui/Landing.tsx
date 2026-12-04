import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BackButton } from './BackButton.tsx'
import { Window } from './Window.tsx'
import { WORLD_CONFIG, type ThemeId } from './worldConfig.ts'

export type LandingWorld = ThemeId

export interface LandingProps {
  onSolo: (theme: ThemeId) => void
  onTogether: (theme: ThemeId) => void
  onThemeChange?: (theme: ThemeId) => void
}

interface PlayChoicesProps extends LandingProps {
  theme: ThemeId
}

function PlayChoices({ theme, onSolo, onTogether }: PlayChoicesProps) {
  const other = theme === 'other'

  return (
    <>
      <div className="play-choices">
        <button type="button" className="play-choice" onClick={() => onSolo(theme)}>
          <span className="play-choice-icon" aria-hidden="true">◎</span>
          <span><strong>Just Me</strong><small>{other ? 'enter the horror photo session' : 'take a four-photo keepsake'}</small></span>
          <span className="play-arrow" aria-hidden="true">→</span>
        </button>
        <button
          type="button"
          className="play-choice together-play-choice"
          disabled={other}
          aria-describedby={other ? 'together-availability' : undefined}
          onClick={() => onTogether(theme)}
        >
          <span className="play-choice-icon" aria-hidden="true">♡</span>
          <span><strong>Together, Apart</strong><small>{other ? 'available outside The Other Side' : 'invite someone to share a photo strip'}</small></span>
          <span className="play-arrow" aria-hidden="true">{other ? 'LOCKED' : '→'}</span>
        </button>
      </div>
      {other && <p id="together-availability" className="availability-note" role="status">Together, Apart isn’t available in The Other Side. Flip the card or choose a seasonal edition to send an invitation.</p>}
    </>
  )
}

export function Landing({ onSolo, onTogether, onThemeChange }: LandingProps) {
  const [theme, setTheme] = useState<ThemeId>('sweet')
  const [cardFace, setCardFace] = useState<'sweet' | 'other'>('sweet')
  const config = WORLD_CONFIG[theme]
  const other = theme === 'other'
  const seasonal = theme === 'christmas' || theme === 'halloween'

  useEffect(() => onThemeChange?.(theme), [onThemeChange, theme])

  // The eyes at the bottom of the Sweet/Other wallpaper start at about 79% of the viewport height.
  // The centred title + window group shrinks just enough to end above them (never below 60%).
  const shell = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = shell.current
    if (!element) return
    const fit = () => {
      element.style.zoom = ''
      if (seasonal || innerWidth < 761) return
      const height = element.getBoundingClientRect().height
      // Centred in (viewport - 48px bottom padding): bottom = (vh - 48) / 2 + h / 2 <= 0.78 vh.
      const room = innerHeight * 0.56 + 48
      const zoom = Math.max(0.6, Math.min(1, room / height))
      if (zoom < 1) element.style.zoom = zoom.toFixed(3)
    }
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [seasonal, theme])

  const flipWorld = () => {
    const next = cardFace === 'sweet' ? 'other' : 'sweet'
    setCardFace(next)
    setTheme(next)
    onThemeChange?.(next)
  }

  const chooseSeason = (next: 'christmas' | 'halloween') => { setTheme(next); onThemeChange?.(next) }
  const returnToMain = () => { setTheme(cardFace); onThemeChange?.(cardFace) }

  return (
    <main className={`stage screen-landing landing-theme-${theme} landing-world-${other ? 'other' : 'sweet'}`} data-theme={theme} data-world={theme}>
      <div className="landing-shell" ref={shell}>
        <header className="landing-identity">
          <p className="caps">A LITTLE PHOTO STUDIO</p>
          <div className="logo-wrap">
            <h1 className="logo" data-text="Smile for the Camera">Smile for the Camera</h1>
          </div>
          <p className="landing-world-status" aria-live="polite">{config.status}</p>
        </header>

        <div className="desktop-layout">
          <div className="device-scene landing-scene">
            <Window variant="device" title={`${theme === 'sweet' ? 'sweet-side' : theme === 'other' ? 'other-side' : `${theme}-edition`}.exe`} className="app-window landing-window">
              {seasonal ? (
                <section className="edition-welcome" aria-labelledby="edition-welcome-title">
                  <BackButton label="Main Studio" onClick={returnToMain} className="back-top" />
                  <div className={`edition-emblem edition-emblem-${theme}`} aria-hidden="true">
                    <img
                      className="edition-art"
                      src={theme === 'christmas' ? '/arts/christmas-transparent.webp' : '/arts/halloween-transparent.webp'}
                      alt=""
                    />
                    <span>{theme === 'christmas' ? '✦ BELLS & BOWS ✦' : '☾ GHOSTS & BOWS ☾'}</span>
                  </div>
                  <div className="edition-intro">
                    <p className="caps">SPECIAL PHOTO BOOTH EDITION</p>
                    <h2 id="edition-welcome-title">{config.shortTitle}</h2>
                    <p>{theme === 'christmas' ? 'A tiny holiday studio for bright, ribbon-wrapped memories.' : 'A moonlit little studio for sweetly spooky keepsakes.'}</p>
                  </div>
                  <div className="edition-play" aria-labelledby="edition-play-title">
                    <div className="landing-section-heading">
                      <span>01</span>
                      <h3 id="edition-play-title">Choose how to play</h3>
                    </div>
                    <PlayChoices theme={theme} onSolo={onSolo} onTogether={onTogether} />
                  </div>
                </section>
              ) : (
                <>
                  <section className="landing-choice-group world-choice-group" aria-labelledby="world-choice-title">
                    <div className="landing-section-heading">
                      <span>01</span>
                      <h2 id="world-choice-title">Choose your world</h2>
                    </div>
                    <p className="world-choice-help">tap the card to turn the world over</p>

                    <div className={`world-flip-scene ${cardFace === 'other' ? 'is-flipped' : ''}`}>
                      <button
                        type="button"
                        className="flip-world-card"
                        aria-label={`${WORLD_CONFIG[cardFace].shortTitle} card — flip to ${WORLD_CONFIG[cardFace === 'sweet' ? 'other' : 'sweet'].shortTitle}`}
                        aria-pressed={theme === cardFace}
                        onClick={flipWorld}
                      >
                        <span className="flip-card-face flip-card-front" aria-hidden={cardFace !== 'sweet'}>
                          <span className="polaroid-photo" />
                          <strong>The Sweet Side</strong>
                          <small>♡ soft, bright, yours ♡</small>
                        </span>
                        <span className="flip-card-face flip-card-back" aria-hidden={cardFace !== 'other'}>
                          <span className="polaroid-photo" />
                          <strong>The Other Side</strong>
                          <small>enter if you dare...</small>
                        </span>
                        <span className="flip-world-label" aria-hidden="true">
                          ↻ Flip to {WORLD_CONFIG[cardFace === 'sweet' ? 'other' : 'sweet'].shortTitle}
                        </span>
                      </button>
                    </div>
                  </section>

                  <section className="landing-choice-group play-choice-group" aria-labelledby="play-choice-title">
                    <div className="landing-section-heading">
                      <span>02</span>
                      <h2 id="play-choice-title">Choose how to play</h2>
                      <small>{other ? 'one experience is available here' : 'make a little memory in this edition'}</small>
                    </div>
                    <PlayChoices theme={theme} onSolo={onSolo} onTogether={onTogether} />
                  </section>
                </>
              )}

              <footer className="landing-footer"><span>EST. 2003 · PRIVATE PHOTO STUDIO</span><small>made with Kiro for Kiroween 2026</small></footer>
            </Window>

            {!seasonal && (
              <div className="mode-strip" aria-hidden="true">
                <img className="strip-image strip-sweet" src="/arts/sweet-photo.webp" alt="" />
                <img className="strip-image strip-bitter" src="/arts/bitter-photo.webp" alt="" />
              </div>
            )}
          </div>

          {!seasonal && (
            <aside className="seasonal-desktop" aria-label="Seasonal editions">
              <p className="season-caption">✦ limited editions ✦</p>
              <button type="button" className="season-window halloween-season" aria-label="HALLOWEEN.EXE · Halloween limited edition" onClick={() => chooseSeason('halloween')}>
                <span className="season-titlebar"><strong>HALLOWEEN</strong></span>
                <span className="season-teaser" aria-hidden="true"><img src="/arts/halloween-transparent.webp" alt="" /></span>
              </button>
              <button type="button" className="season-window christmas-season" aria-label="CHRISTMAS.EXE · Christmas limited edition" onClick={() => chooseSeason('christmas')}>
                <span className="season-titlebar"><strong>CHRISTMAS</strong></span>
                <span className="season-teaser" aria-hidden="true"><img src="/arts/christmas-transparent.webp" alt="" /></span>
              </button>
            </aside>
          )}
        </div>
      </div>
    </main>
  )
}
