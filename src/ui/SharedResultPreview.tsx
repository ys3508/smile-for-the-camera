import { useEffect, useMemo, useState } from 'react'
import type { Booth, PhotoLayout } from '../booth/index.ts'
import { Window } from './Window.tsx'
import { BackButton } from './BackButton.tsx'
import { WORLD_CONFIG, type ThemeId } from './worldConfig.ts'

const cssColor = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(token).trim()

export function SharedResultPreview({ booth, layout, theme, onReview, onCustomize, onHome }: {
  booth: Booth
  layout: PhotoLayout
  theme: ThemeId
  onReview: () => void
  onCustomize: () => void
  onHome: () => void
}) {
  const config = WORLD_CONFIG[theme]
  const [url, setUrl] = useState<string | null>(null)
  const [printing, setPrinting] = useState(false)
  const [progress, setProgress] = useState(booth.printer.progress)
  const options = useMemo(() => ({ layout, background: cssColor(config.backgroundToken), frame: config.defaultFrame, stickers: [], outline: config.photoOutlineToken ? cssColor(config.photoOutlineToken) : undefined }), [config.backgroundToken, config.defaultFrame, config.photoOutlineToken, layout])
  useEffect(() => booth.printer.onChange(setProgress), [booth])
  useEffect(() => {
    let active = true
    let made: string | null = null
    booth.buildComposition(options).then((blob) => {
      if (!active) return
      made = URL.createObjectURL(blob)
      setUrl(made)
    })
    return () => { active = false; if (made) URL.revokeObjectURL(made) }
  }, [booth, booth.state.filter, booth.state.filterAmount, options])
  const print = () => {
    setPrinting(true)
    booth.printer.reset()
    booth.printer.feed().catch(() => {})
  }
  return (
    <main className={`stage shared-result-stage theme-${theme} ${config.horror ? 'other-result' : ''}`}>
      <Window variant="device" title="your photos are ready.exe" headingLevel={1} className="app-window shared-result-window">
        <div className="shared-result-content">
          <header><p className="eyebrow">Four clean photographs</p><h1>You&apos;re picture perfect!</h1><p>Your world&apos;s photographic look is ready. Review and Customize are optional.</p></header>
          <div className={`shared-result-print ${printing ? 'is-printing' : ''}`}>
            {url ? <img src={url} alt={`Your ${theme} ${layout} result`} style={{ transform: `translateY(${printing ? (progress - 1) * 100 : 0}%)` }} /> : <p role="status">developing preview…</p>}
          </div>
          <div className="shared-result-actions">
            <button type="button" className="primary" onClick={print}>Print My Photos</button>
            <button type="button" onClick={onCustomize}>Customize</button>
            <button type="button" onClick={onReview}>Review &amp; Retake</button>
            {url && <a className="button" href={url} download={`smile-for-the-camera-${theme}.png`}>Download PNG</a>}
            {url && typeof navigator.share === 'function' && <button type="button" onClick={async () => { const blob = await fetch(url).then((r) => r.blob()); const file = new File([blob], `smile-for-the-camera-${theme}.png`, { type: 'image/png' }); if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Smile for the Camera' }) }}>Share</button>}
          </div>
          <div className="window-action-row"><BackButton label="Home" onClick={onHome} /></div>
        </div>
      </Window>
    </main>
  )
}
