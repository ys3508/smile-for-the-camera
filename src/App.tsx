import { useEffect, useState } from 'react'
import { AnalogLayer } from './ui/AnalogLayer.tsx'
import { Collage } from './ui/Collage.tsx'
import { Landing } from './ui/Landing.tsx'
import type { LandingWorld } from './ui/Landing.tsx'
import { OtherSide } from './ui/OtherSide.tsx'
import { OtherUploadFlow } from './ui/OtherUploadFlow.tsx'
import { SessionSetup } from './ui/SessionSetup.tsx'
import type { SessionChoice } from './ui/SessionSetup.tsx'
import { createDemoBooth } from './ui/demoBooth.ts'
import { SweetSide } from './ui/SweetSide.tsx'
export default function App() {
  const demo = import.meta.env.DEV && new URLSearchParams(location.search).get('mock') === '1'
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
  const [screen, setScreen] = useState<'landing' | 'sweet' | 'other-setup' | 'other' | 'other-upload'>(() => inviteToken ? 'sweet' : 'landing')
  const [otherChoice, setOtherChoice] = useState<SessionChoice | null>(null)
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

  const exitSweet = () => {
    if (location.hash.startsWith('#together-apart=')) history.replaceState(null, '', location.pathname + location.search)
    setInviteToken(null)
    setScreen('landing')
  }
  const enterSolo = (world: LandingWorld) => {
    if (world === 'other') {
      setScreen('other-setup')
      return
    }
    setSweetEntry('solo')
    setScreen('sweet')
  }
  const enterTogether = () => {
    setSweetEntry('together')
    setScreen('sweet')
  }
  return (
    <>
      <Collage />
      <AnalogLayer />
      {screen === 'sweet' ? (
        <SweetSide onExit={exitSweet} inviteToken={inviteToken} initialExperience={sweetEntry} guidedSetup />
      ) : screen === 'other' ? (
        <>
          <div className="other-world" aria-hidden="true" />
          <OtherSide
            onNavigate={() => setScreen('sweet')}
            makeBooth={demo ? ({ synth }) => createDemoBooth(synth) : undefined}
            layout={otherChoice?.layout ?? 'strip'}
          />
        </>
      ) : screen === 'other-upload' && otherChoice ? (
        <>
          <div className="other-world" aria-hidden="true" />
          <OtherUploadFlow choice={otherChoice} onBack={() => setScreen('other-setup')} />
        </>
      ) : screen === 'other-setup' ? (
        <>
          <div className="other-world" aria-hidden="true" />
          <SessionSetup
            world="other"
            onBack={() => setScreen('landing')}
            onContinue={(choice) => {
              setOtherChoice(choice)
              setScreen(choice.source === 'camera' ? 'other' : 'other-upload')
            }}
          />
        </>
      ) : (
        <Landing onSolo={enterSolo} onTogether={enterTogether} />
      )}
    </>
  )
}
