import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type {
  Booth,
  BoothState,
  CompositionFrame,
  CompositionOptions,
  Img,
  PhotoLayout,
  PlacedSticker,
  StickerShape,
} from '../booth/index.ts'
import { BackButton } from './BackButton.tsx'
import { FramePicker } from './FramePicker.tsx'
import { FilterPicker } from './Toolbar.tsx'
import { Window } from './Window.tsx'
import { WORLD_CONFIG, type ThemeId } from './worldConfig.ts'

const COLOR_TOKENS = ['--memory-paper', '--memory-pink', '--memory-lavender', '--memory-blue', '--memory-night', '--memory-cream'] as const
const cssColor = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(token).trim()
const FRAME_LABEL: Record<CompositionFrame, string> = {
  plain: 'No frame', doodle: 'Doodle', ribbon: 'Ribbon', diary: 'Digital diary', nightmare: 'Sweet nightmare',
  christmas: 'Christmas keepsake', halloween: 'Moonlit Halloween',
}

function newSticker(shape: StickerShape, index: number): PlacedSticker {
  return { id: `${shape}-${Date.now()}-${index}`, shape, x: 0.5, y: 0.5, size: 0.065, color: cssColor(shape === 'circle' ? '--memory-hot' : '--memory-violet') }
}

function stickerGroup(kind: 'dots' | 'sparkles', start: number): PlacedSticker[] {
  const colors = ['--memory-hot', '--memory-blue', '--memory-violet', '--memory-cream']
  const points = [[0.24, 0.22], [0.34, 0.18], [0.3, 0.3], [0.2, 0.32]]
  return points.map(([x, y], index) => ({
    id: `${kind}-${Date.now()}-${start + index}`,
    shape: kind === 'dots' ? 'circle' : index % 2 ? 'sparkle' : 'star',
    x: x!, y: y!, size: 0.035 + index * 0.008, color: cssColor(colors[index]!),
  }))
}

function FilterSource({ image }: { image?: Img }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context || !image) return
    const scale = Math.max(canvas.width / image.width, canvas.height / image.height)
    const width = canvas.width / scale
    const height = canvas.height / scale
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, (image.width - width) / 2, (image.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height)
  }, [image])
  return <canvas ref={ref} className="filter-source-canvas" width={320} height={240} aria-hidden="true" />
}

export function CustomizeScreen({
  booth,
  state,
  initialLayout,
  theme = 'sweet',
  onBack,
  onAgain,
  onHome,
}: {
  booth: Booth
  state: BoothState
  initialLayout: PhotoLayout
  theme?: ThemeId
  onBack: () => void
  onAgain: () => void
  onHome: () => void
}) {
  const config = WORLD_CONFIG[theme]
  const [layout, setLayout] = useState(initialLayout)
  const [background, setBackground] = useState(() => cssColor(config.backgroundToken))
  const [frame, setFrame] = useState<CompositionFrame>(config.defaultFrame)
  const [stickers, setStickers] = useState<PlacedSticker[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [panel, setPanel] = useState<'layout' | 'filters' | 'colors' | 'frames' | 'stickers'>('layout')
  const preview = useRef<HTMLDivElement>(null)
  const options = useMemo<CompositionOptions>(() => ({ layout, background, frame, stickers }), [layout, background, frame, stickers])

  useEffect(() => {
    document.getElementById('root')?.scrollTo({ top: 0, left: 0 })
  }, [])

  useEffect(() => {
    let active = true
    let made: string | null = null
    booth.buildComposition(options).then((blob) => {
      if (!active) return
      made = URL.createObjectURL(blob)
      setUrl(made)
      setFailed(false)
    }).catch(() => active && setFailed(true))
    return () => { active = false; if (made) URL.revokeObjectURL(made) }
  }, [booth, state.filter, state.filterAmount, state.shots, options])

  const updateSticker = (id: string, patch: Partial<PlacedSticker>) => setStickers((all) => all.map((item) => item.id === id ? { ...item, ...patch } : item))
  const positionSticker = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    const move = (next: PointerEvent) => {
      const bounds = preview.current?.getBoundingClientRect()
      if (!bounds) return
      updateSticker(id, {
        x: Math.max(0, Math.min(1, (next.clientX - bounds.left) / bounds.width)),
        y: Math.max(0, Math.min(1, (next.clientY - bounds.top) / bounds.height)),
      })
    }
    event.currentTarget.addEventListener('pointermove', move)
    event.currentTarget.addEventListener('pointerup', () => event.currentTarget.removeEventListener('pointermove', move), { once: true })
  }
  const chosen = stickers.find((sticker) => sticker.id === selected)

  return (
    <main className={`stage customize-stage theme-${theme} ${config.horror ? 'other-customize' : ''}`}>
      <Window variant="device" title="decorate your memory.exe" headingLevel={1} className="app-window customize-window">
        <div className="customize-content">
          <FilterSource image={state.shots[0]?.thumb} />
          <header><p className="eyebrow">Step 5 of 6</p><h1>Make it yours</h1><p>The preview is the file you’ll save — no surprise decorations later.</p></header>
          <div className="customize-layout">
            <div className={`composition-preview preview-${layout}`} ref={preview}>
              {url ? <img src={url} alt={`Customized four-photo ${layout}`} /> : <p role="status">developing preview…</p>}
              {stickers.map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  className={`sticker-handle ${selected === sticker.id ? 'selected' : ''}`}
                  style={{ left: `${sticker.x * 100}%`, top: `${sticker.y * 100}%`, width: `${sticker.size * 200}%`, aspectRatio: '1' }}
                  aria-label={`Move ${sticker.shape} sticker`}
                  onClick={() => setSelected(sticker.id)}
                  onPointerDown={(event) => positionSticker(event, sticker.id)}
                />
              ))}
            </div>
            <section className="customizer" aria-label="Photo customization controls">
              <div className="customizer-tabs" role="tablist">
                {(['layout', 'filters', 'colors', 'frames', 'stickers'] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={panel === tab} onClick={() => setPanel(tab)}>{tab}</button>)}
              </div>
              <div className="customizer-panel">
                {panel === 'layout' && <div className="compact-options"><button type="button" aria-pressed={layout === 'strip'} onClick={() => setLayout('strip')}>Classic Strip</button><button type="button" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}>2 × 2 Grid</button></div>}
                {panel === 'filters' && <FilterPicker value={state.filter} amount={state.filterAmount} side={config.filterSide} onChange={(look) => booth.setFilter(look)} onAmount={(amount) => booth.setFilterAmount(amount)} />}
                {panel === 'colors' && <div className="color-controls"><div className="color-swatches">{COLOR_TOKENS.map((token) => { const color = cssColor(token); return <button key={token} type="button" aria-label={`Use ${color}`} aria-pressed={background === color} style={{ background: `var(${token})` }} onClick={() => setBackground(color)} /> })}</div><label>Custom color <input type="color" value={background} onChange={(e) => setBackground(e.currentTarget.value)} /></label><label>HEX <input value={background} pattern="#[0-9a-fA-F]{6}" maxLength={7} onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.currentTarget.value) && setBackground(e.currentTarget.value)} /></label></div>}
                {panel === 'frames' && <div className="frame-controls"><button type="button" className={frame === 'plain' ? 'selected' : ''} onClick={() => setFrame('plain')}>No frame · clean</button><FramePicker value={frame === 'plain' ? 'doodle' : frame} onChange={setFrame} /> <p>{FRAME_LABEL[frame]}</p></div>}
                {panel === 'stickers' && <div className="sticker-controls"><p>Each shape is an independent, solid-color object.</p><div className="compact-options"><button type="button" onClick={() => { const item = newSticker('circle', stickers.length); setStickers((all) => [...all, item]); setSelected(item.id) }}>● Add circle</button><button type="button" onClick={() => { const item = newSticker('star', stickers.length); setStickers((all) => [...all, item]); setSelected(item.id) }}>★ Add star</button><button type="button" onClick={() => { const item = newSticker('sparkle', stickers.length); setStickers((all) => [...all, item]); setSelected(item.id) }}>✦ Add sparkle</button><button type="button" onClick={() => setStickers((all) => [...all, ...stickerGroup('dots', all.length)])}>Multicolor dot group</button><button type="button" onClick={() => setStickers((all) => [...all, ...stickerGroup('sparkles', all.length)])}>Multicolor star group</button></div>{chosen && <div className="sticker-properties"><label>Color <input type="color" value={chosen.color} onChange={(e) => updateSticker(chosen.id, { color: e.currentTarget.value })} /></label><label>Size <input type="range" min="3" max="18" value={chosen.size * 100} onChange={(e) => updateSticker(chosen.id, { size: Number(e.currentTarget.value) / 100 })} /></label><button type="button" onClick={() => { setStickers((all) => all.filter((item) => item.id !== chosen.id)); setSelected(null) }}>Remove sticker</button></div>}</div>}
              </div>
            </section>
          </div>
          {failed && <p role="alert">The preview could not be rendered. Your originals are still safe.</p>}
          <div className="customize-actions"><BackButton label="Back to review" onClick={onBack} /><button type="button" onClick={onHome}>Home</button><button type="button" onClick={onAgain}>Take another</button>{url && <a className="button primary" href={url} download={layout === 'grid' ? 'smile-for-the-camera-grid.png' : 'smile-for-the-camera-strip.png'}>Done · Save PNG</a>}{url && typeof navigator.share === 'function' && <button type="button" onClick={async () => { const blob = await fetch(url).then((response) => response.blob()); const file = new File([blob], 'smile-for-the-camera.png', { type: 'image/png' }); if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Smile for the Camera' }) }}>Share</button>}</div>
        </div>
      </Window>
    </main>
  )
}
