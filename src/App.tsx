import { useState } from 'react'
import { Collage } from './ui/Collage.tsx'
import { Landing } from './ui/Landing.tsx'
import { OtherSide } from './ui/OtherSide.tsx'
import { SweetSide } from './ui/SweetSide.tsx'
export default function App() {
  const [screen, setScreen] = useState<'landing' | 'sweet' | 'other'>('landing')
  return (
    <>
      <Collage />
      {screen === 'sweet' ? (
        <SweetSide onExit={() => setScreen('landing')} />
      ) : screen === 'other' ? (
        <OtherSide onNavigate={() => setScreen('sweet')} />
      ) : (
        <Landing onSweet={() => setScreen('sweet')} onOther={() => setScreen('other')} />
      )}
    </>
  )
}
