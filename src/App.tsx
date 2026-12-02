import { useState } from 'react'
import { Landing } from './ui/Landing.tsx'
import { SweetSide } from './ui/SweetSide.tsx'

export default function App() {
  const [screen, setScreen] = useState<'landing' | 'sweet'>('landing')
  if (screen === 'sweet') return <SweetSide onExit={() => setScreen('landing')} />
  return <Landing onSweet={() => setScreen('sweet')} />
}
