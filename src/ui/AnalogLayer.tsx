import { useEffect, useRef, useState } from 'react'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const GRAIN_FPS = 12

function prefersReducedMotion() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
}

export function AnalogLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion)
  const [clockSeconds, setClockSeconds] = useState(() => Math.floor(Date.now() / 1000) % 600)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return

    const media = window.matchMedia(REDUCED_MOTION_QUERY)
    const updatePreference = () => setReducedMotion(media.matches)
    media.addEventListener('change', updatePreference)
    return () => media.removeEventListener('change', updatePreference)
  }, [])

  useEffect(() => {
    if (reducedMotion) return

    const timer = window.setInterval(() => {
      setClockSeconds((seconds) => (seconds + 1) % 600)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [reducedMotion])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || reducedMotion) return

    const context = canvas.getContext('2d')
    if (!context) return

    const tokenColor = getComputedStyle(document.documentElement).getPropertyValue('--static').trim()
    if (!tokenColor) return

    const sampler = document.createElement('canvas')
    sampler.width = 1
    sampler.height = 1
    const samplerContext = sampler.getContext('2d')
    if (!samplerContext) return
    samplerContext.fillStyle = tokenColor
    samplerContext.fillRect(0, 0, 1, 1)
    const [red, green, blue] = samplerContext.getImageData(0, 0, 1, 1).data

    const resize = () => {
      canvas.width = Math.max(1, Math.ceil(window.innerWidth / 3))
      canvas.height = Math.max(1, Math.ceil(window.innerHeight / 3))
    }

    const drawGrain = () => {
      const frame = context.createImageData(canvas.width, canvas.height)
      for (let pixel = 0; pixel < frame.data.length; pixel += 4) {
        frame.data[pixel] = red
        frame.data[pixel + 1] = green
        frame.data[pixel + 2] = blue
        frame.data[pixel + 3] = Math.random() > 0.55 ? Math.floor(80 + Math.random() * 120) : 0
      }
      context.putImageData(frame, 0, 0)
    }

    resize()
    drawGrain()
    window.addEventListener('resize', resize)
    const timer = window.setInterval(drawGrain, 1000 / GRAIN_FPS)

    return () => {
      window.removeEventListener('resize', resize)
      window.clearInterval(timer)
    }
  }, [reducedMotion])

  const minute = 50 + Math.floor(clockSeconds / 60)
  const second = String(clockSeconds % 60).padStart(2, '0')

  return (
    <div className="analog-layer" aria-hidden="true">
      <div className="analog-scanlines" />
      {!reducedMotion && (
        <>
          <canvas ref={canvasRef} className="analog-grain" />
          <time className="analog-timestamp" dateTime={`2003-10-31T23:${minute}:${second}`}>
            PLAY ▶ 2003-10-31 23:{minute}:{second}
          </time>
        </>
      )}
    </div>
  )
}
