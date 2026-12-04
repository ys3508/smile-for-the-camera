import { createBooth } from '../booth/index.ts'
import type { Booth } from '../booth/index.ts'
import type { Synth } from '../audio/synth.ts'

/** Local-development camera used only with ?mock=1 for two-context acceptance testing. */
export function createDemoBooth(synth?: Synth): Booth {
  const source = Object.assign(document.createElement('canvas'), { width: 960, height: 720 })
  const ctx = source.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  let shot = 0
  const guest = new URLSearchParams(location.search).has('mockInvite')

  const paint = (index: number) => {
    const styles = getComputedStyle(document.documentElement)
    const paper = styles.getPropertyValue('--paper').trim()
    const pink = styles.getPropertyValue(guest ? '--mint' : '--pink-milk').trim()
    const hot = styles.getPropertyValue(guest ? '--mauve' : '--marker').trim()
    const ink = styles.getPropertyValue('--plum-black').trim()
    ctx.fillStyle = index % 2 ? pink : paper
    ctx.fillRect(0, 0, source.width, source.height)
    ctx.fillStyle = hot
    ctx.beginPath()
    ctx.arc(480, 290, 170 + index * 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = paper
    ctx.beginPath()
    ctx.arc(425, 260, 18, 0, Math.PI * 2)
    ctx.arc(535, 260, 18, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = ink
    ctx.lineWidth = 14
    ctx.beginPath()
    ctx.arc(480, 310, 80, 0.15 * Math.PI, 0.85 * Math.PI)
    ctx.stroke()
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.font = `42px ${styles.getPropertyValue('--font-pixel')}`
    ctx.fillText(`${guest ? 'GUEST' : 'HOST'} PHOTO ${index + 1}`, 480, 610)
  }
  paint(0)
  const stream = source.captureStream(5)

  return createBooth({
    synth,
    getUserMedia: async () => stream,
    grab: async () => {
      paint(shot)
      const bitmap = await createImageBitmap(source)
      shot += 1
      paint(shot % 4)
      return bitmap
    },
    sleep: async (_ms, signal) => {
      if (signal.aborted) throw new DOMException('Booth ended', 'AbortError')
      await new Promise((resolve) => setTimeout(resolve, 12))
    },
  })
}
