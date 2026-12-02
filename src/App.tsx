import { useState } from 'react'
import { Collage } from './ui/Collage.tsx'
import { Landing } from './ui/Landing.tsx'
import { SweetSide } from './ui/SweetSide.tsx'

export default function App() {
  const [screen, setScreen] = useState<'landing' | 'sweet'>('landing')
  return (
    <>
      <Collage />
      {screen === 'sweet' ? (
        <SweetSide onExit={() => setScreen('landing')} />
      ) : (
        <Landing onSweet={() => setScreen('sweet')} />
      )}
    </>
  )
}
