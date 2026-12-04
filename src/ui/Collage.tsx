import { useEffect, useRef } from 'react'
import { Key, KeyholePlate, Ornament, PearlChain, Star } from './Stickers.tsx'

const PLEAS = Array.from({ length: 42 }, (_, i) => `please smile${i % 3 === 2 ? ' ...' : ''}`)
const EYES = Array.from({ length: 8 }, (_, i) => i)

interface NoisePanelProps {
  className: string
  colorToken: '--static' | '--ash'
}

function NoisePanel({ className, colorToken }: NoisePanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const tokenColor = getComputedStyle(document.documentElement).getPropertyValue(colorToken).trim()
    if (!tokenColor) return

    const sampler = document.createElement('canvas')
    sampler.width = 1
    sampler.height = 1
    const samplerContext = sampler.getContext('2d')
    if (!samplerContext) return
    samplerContext.fillStyle = tokenColor
    samplerContext.fillRect(0, 0, 1, 1)
    const [red, green, blue] = samplerContext.getImageData(0, 0, 1, 1).data

    canvas.width = 180
    canvas.height = 140
    const noise = context.createImageData(canvas.width, canvas.height)
    for (let pixel = 0; pixel < noise.data.length; pixel += 4) {
      noise.data[pixel] = red
      noise.data[pixel + 1] = green
      noise.data[pixel + 2] = blue
      noise.data[pixel + 3] = Math.random() > 0.48 ? Math.floor(45 + Math.random() * 190) : 0
    }
    context.putImageData(noise, 0, 0)
  }, [colorToken])

  return <canvas ref={canvasRef} className={`collage-noise ${className}`} aria-hidden="true" />
}

const SPARKLES = Array.from({ length: 20 }, (_, i) => ({
  left: `${4 + ((i * 37) % 91)}%`,
  top: `${9 + ((i * 29) % 82)}%`,
  size: `${10 + (i % 4) * 5}px`,
}))

/** Full-bleed painted scrapbook background. Every shape is original SVG/CSS artwork. */
export function Collage() {
  return (
    <div className="collage" aria-hidden="true">
      <svg className="collage-paint" viewBox="0 0 1200 800" preserveAspectRatio="none">
        <defs>
          <filter id="paint-a" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="3" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="44" />
          </filter>
          <filter id="paint-b" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="19" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="32" />
          </filter>
          <filter id="fragment-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="4" seed="31" result="n" />
            <feColorMatrix in="n" values=".6 0 0 0 .25  0 .5 0 0 .3  0 0 .7 0 .35  0 0 0 .42 0" />
          </filter>
          <linearGradient id="edge-mask" x1="0" x2="1">
            <stop offset="0" stopColor="var(--paper)" stopOpacity="0" />
            <stop offset=".18" stopColor="var(--paper)" stopOpacity="1" />
            <stop offset=".82" stopColor="var(--paper)" stopOpacity="1" />
            <stop offset="1" stopColor="var(--paper)" stopOpacity="0" />
          </linearGradient>
          <mask id="fragment-mask">
            <rect width="100%" height="100%" fill="url(#edge-mask)" />
          </mask>
        </defs>
        <path className="paint-layer paint-one" d="M-80 90 C190 -40 390 120 590 35 C820 -60 1030 30 1280 -35 L1280 390 C980 320 820 420 600 340 C360 250 160 380 -80 300Z" filter="url(#paint-a)" />
        <path className="paint-layer paint-two" d="M-100 500 C180 380 340 570 570 460 C780 360 1020 490 1300 350 L1300 850 H-100Z" filter="url(#paint-b)" />
        <path className="paint-layer paint-three" d="M-40 0 H440 C380 180 260 290 -40 330Z" filter="url(#paint-b)" />
        <path className="paint-layer paint-four" d="M820 -30 H1240 V600 C1050 530 900 370 820 -30Z" filter="url(#paint-a)" />
      </svg>

      <div className="horror-panel horror-panel-plea">
        <NoisePanel className="plea-noise" colorToken="--static" />
        <div className="please-wall">
          {PLEAS.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
      </div>
      <div className="horror-panel horror-panel-ash">
        <NoisePanel className="ash-noise" colorToken="--static" />
      </div>
      <div className="horror-halftone" />
      <div className="horror-gingham" />
      <div className="cute-eye-row">
        {EYES.map((eye) => (
          <svg key={eye} className="cute-eye" viewBox="0 0 34 22">
            <path className="cute-eye-white" d="M2 12 Q17 -1 32 12 Q17 24 2 12Z" />
            <circle className="cute-eye-pupil" cx={17 + ((eye % 3) - 1) * 2} cy="12" r="4.2" />
            <path className="cute-eye-lashes" d="M7 6 L4 2 M12 3 L11 0 M22 3 L23 0 M27 6 L30 2" />
          </svg>
        ))}
      </div>

      <svg className="photo-fragment fragment-a" viewBox="0 0 360 240">
        <rect width="360" height="240" className="fragment-base" mask="url(#fragment-mask)" />
        <rect width="360" height="240" filter="url(#fragment-noise)" mask="url(#fragment-mask)" />
      </svg>
      <svg className="photo-fragment fragment-b" viewBox="0 0 360 240">
        <path d="M10 18 L350 0 L338 229 L25 240 L0 205Z" className="fragment-base alt" />
        <path d="M10 18 L350 0 L338 229 L25 240 L0 205Z" filter="url(#fragment-noise)" />
      </svg>
      <svg className="photo-fragment fragment-c" viewBox="0 0 360 240">
        <path d="M0 8 L345 16 L360 215 L24 240 L8 180Z" className="fragment-base pale" mask="url(#fragment-mask)" />
        <path d="M0 8 L345 16 L360 215 L24 240 L8 180Z" filter="url(#fragment-noise)" mask="url(#fragment-mask)" />
      </svg>

      <div className="collage-halftone" />
      <div className="collage-doily-ring" />
      <Ornament className="orn-a" />
      <Ornament className="orn-b" />
      <Key className="collage-key" />
      <KeyholePlate className="collage-keyhole" />
      <PearlChain className="collage-pearls" />
      <div className="collage-scrollwork scrollwork-a" />
      <div className="collage-scrollwork scrollwork-b" />
      <div className="sparkle-field">
        {SPARKLES.map((s, i) => (
          <span
            key={i}
            className={`sparkle-wrap sparkle-${i % 4}`}
            style={{ left: s.left, top: s.top, width: s.size, height: s.size }}
          >
            <Star className="collage-sparkle" />
          </span>
        ))}
      </div>
    </div>
  )
}
