import { useEffect, useState } from 'react'
import { AnalogLayer } from './ui/AnalogLayer.tsx'
import { Collage } from './ui/Collage.tsx'
import { Landing } from './ui/Landing.tsx'
import type { LandingWorld } from './ui/Landing.tsx'
import { createDemoBooth } from './ui/demoBooth.ts'
import { SweetSide } from './ui/SweetSide.tsx'
import { WorldPhotoBooth } from './ui/WorldPhotoBooth.tsx'
import { WORLD_CONFIG, type ThemeId } from './ui/worldConfig.ts'
export default function App() {
  const query = new URLSearchParams(location.search)
  const demo = import.meta.env.DEV && query.get('mock') === '1'
  const horrorSeedParam = query.get('horrorSeed')
  const requestedHorrorSeed = horrorSeedParam === null ? Number.NaN : Number(horrorSeedParam)
  const horrorSeed = import.meta.env.DEV && Number.isInteger(requestedHorrorSeed) ? requestedHorrorSeed : undefined
  const invitationToken = () => {
    const match = /^#together-apart=([^&]+)$/.exec(location.hash)
    if (!match) return null
    try {
      return decodeURIComponent(match[1])
    } catch {
      return null
    }
  }
  const [inviteToken, setInviteToken] = useState<string | null>(invitationToken)
  const [screen, setScreen] = useState<'landing' | 'sweet' | 'solo'>(() => inviteToken ? 'sweet' : 'landing')
  const [activeTheme, setActiveTheme] = useState<ThemeId>('sweet')
  const [sweetEntry, setSweetEntry] = useState<'solo' | 'together'>(() => inviteToken ? 'together' : 'solo')

  useEffect(() => {
    const onHash = () => {
      const token = invitationToken()
      setInviteToken(token)
      if (token) {
        setSweetEntry('together')
        setScreen('sweet')
      }
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme
    return () => { delete document.documentElement.dataset.theme }
  }, [activeTheme])

  const exitSweet = () => {
    if (location.hash.startsWith('#together-apart=')) history.replaceState(null, '', location.pathname + location.search)
    setInviteToken(null)
    setScreen('landing')
  }
  const enterSolo = (world: LandingWorld) => {
    setActiveTheme(world)
    setScreen('solo')
  }
  const enterTogether = (theme: ThemeId) => {
    setActiveTheme(theme)
    setSweetEntry('together')
    setScreen('sweet')
  }
  return (
    <>
      <div
        className="theme-wallpaper"
        style={{ backgroundImage: `url(${WORLD_CONFIG[activeTheme].background})` }}
        aria-hidden="true"
      />
      <Collage />
      <AnalogLayer />
      {screen === 'sweet' ? (
        <SweetSide onExit={exitSweet} inviteToken={inviteToken} initialExperience={sweetEntry} guidedSetup theme={activeTheme} onThemeChange={setActiveTheme} />
      ) : screen === 'solo' ? (
        <WorldPhotoBooth theme={activeTheme} onExit={() => setScreen('landing')} makeBooth={demo ? () => createDemoBooth() : undefined} horrorSeed={horrorSeed} />
      ) : (
        <Landing onSolo={enterSolo} onTogether={enterTogether} onThemeChange={setActiveTheme} />
      )}
    </>
  )
}
