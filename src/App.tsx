import { useEffect, useState } from 'react'
import { AnalogLayer } from './ui/AnalogLayer.tsx'
import { Collage } from './ui/Collage.tsx'
import { Landing } from './ui/Landing.tsx'
import { OtherSide } from './ui/OtherSide.tsx'
import { SweetSide } from './ui/SweetSide.tsx'
export default function App() {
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
  const [screen, setScreen] = useState<'landing' | 'sweet' | 'other'>(() => inviteToken ? 'sweet' : 'landing')

  useEffect(() => {
    const onHash = () => {
      const token = invitationToken()
      setInviteToken(token)
      if (token) setScreen('sweet')
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const exitSweet = () => {
    if (location.hash.startsWith('#together-apart=')) history.replaceState(null, '', location.pathname + location.search)
    setInviteToken(null)
    setScreen('landing')
  }
  return (
    <>
      <Collage />
      <AnalogLayer />
      {screen === 'sweet' ? (
        <SweetSide onExit={exitSweet} inviteToken={inviteToken} />
      ) : screen === 'other' ? (
        <>
          <div className="other-world" aria-hidden="true" />
          <OtherSide onNavigate={() => setScreen('sweet')} />
        </>
      ) : (
        <Landing onSweet={() => setScreen('sweet')} onOther={() => setScreen('other')} />
      )}
    </>
  )
}
