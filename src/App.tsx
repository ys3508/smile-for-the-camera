import { useState } from 'react'
import { AnalogLayer } from './ui/AnalogLayer.tsx'
import { Collage } from './ui/Collage.tsx'
import { Landing } from './ui/Landing.tsx'
import { OtherSide } from './ui/OtherSide.tsx'
import { SweetSide } from './ui/SweetSide.tsx'
export default function App() {
  const [screen, setScreen] = useState<'landing' | 'sweet' | 'other'>('landing')
  return (
    <>
      <Collage />
      <AnalogLayer />
      {screen === 'sweet' ? (
        <SweetSide onExit={() => setScreen('landing')} />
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
