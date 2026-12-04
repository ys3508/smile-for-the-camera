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
  StickerSetItem,
  StickerShape,
} from '../booth/index.ts'
import { arrangeStickerSet, edgeSpot, STICKER_DEFAULT_WIDTH, stickerSizeFor, stickerWidthShare } from '../booth/index.ts'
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

/** One-tap sticker sets per world, built only from the existing sticker artwork. Colours are theme tokens. */
type StickerSet = { id: string; label: string; items: readonly (readonly [StickerShape, string])[] }
const STICKER_SETS: Record<ThemeId, readonly StickerSet[]> = {
  sweet: [
    { id: 'ribbons-hearts', label: 'Ribbons & hearts', items: [['bow', '--memory-hot'], ['heart', '--memory-hot'], ['heart', '--memory-pink'], ['bow', '--memory-violet']] },
    { id: 'stars', label: 'Stars', items: [['star', '--memory-cream'], ['sparkle', '--memory-paper'], ['star', '--memory-hot'], ['sparkle', '--memory-blue']] },
  ],
  other: [
    { id: 'bows-bats', label: 'Bows & bats', items: [['bow', '--memory-hot'], ['bat', '--memory-night'], ['heart', '--memory-hot'], ['bat', '--memory-night']] },
    { id: 'stars', label: 'Stars', items: [['star', '--memory-violet'], ['sparkle', '--memory-paper'], ['star', '--memory-hot']] },
  ],
  halloween: [
    { id: 'bats-moons', label: 'Bats & moons', items: [['bat', '--halloween-plum'], ['moon', '--memory-cream'], ['bat', '--halloween-violet'], ['star', '--halloween-lilac']] },
    { id: 'ghosts-pumpkins', label: 'Ghosts & pumpkins', items: [['ghost', '--memory-paper'], ['pumpkin', '--halloween-rose'], ['ghost', '--halloween-lilac'], ['pumpkin', '--memory-pink']] },
  ],
  christmas: [
    { id: 'bows-snow', label: 'Bows & snow', items: [['bow', '--christmas-accent'], ['sparkle', '--memory-paper'], ['circle', '--memory-paper'], ['sparkle', '--christmas-cream']] },
    { id: 'stars', label: 'Stars', items: [['star', '--christmas-champagne'], ['sparkle', '--christmas-cream'], ['star', '--christmas-accent']] },
  ],
}
const SINGLE_STICKERS: readonly (readonly [StickerShape, string, string])[] = [
  ['circle', '● Add circle', '--memory-hot'], ['star', '★ Add star', '--memory-violet'], ['sparkle', '✦ Add sparkle', '--memory-violet'],
  ['heart', '♥ Add heart', '--memory-hot'], ['bow', 'Add bow', '--memory-hot'], ['moon', '☾ Add moon', '--memory-cream'],
  ['bat', 'Add bat', '--memory-night'], ['ghost', 'Add ghost', '--memory-paper'], ['pumpkin', 'Add pumpkin', '--halloween-rose'],
  ['blossom', '✿ Add blossom', '--memory-pink'],
]

function newSticker(shape: StickerShape, token: string, index: number, layout: PhotoLayout): PlacedSticker {
  return { id: `${shape}-${Date.now()}-${index}`, shape, ...edgeSpot(layout, index), size: stickerSizeFor(layout, STICKER_DEFAULT_WIDTH), rotation: 0, color: cssColor(token) }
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
}: {
  booth: Booth
  state: BoothState
  initialLayout: PhotoLayout
  theme?: ThemeId
  onBack: () => void
  onAgain: () => void
}) {
  const config = WORLD_CONFIG[theme]
  const [layout, setLayout] = useState(initialLayout)
  const [background, setBackground] = useState(() => cssColor(config.backgroundToken))
  const [frame, setFrame] = useState<CompositionFrame>(config.defaultFrame)
  const [stickers, setStickers] = useState<PlacedSticker[]>([])
  const [stickerSet, setStickerSet] = useState<{ id: string; seed: number } | null>(null)
  const sets = STICKER_SETS[theme]
  const [selected, setSelected] = useState<string | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [panel, setPanel] = useState<'layout' | 'filters' | 'colors' | 'frames' | 'stickers'>('filters')
  const preview = useRef<HTMLDivElement>(null)
  const outline = frame === 'plain' && config.photoOutlineToken ? cssColor(config.photoOutlineToken) : undefined
  const options = useMemo<CompositionOptions>(() => ({ layout, background, frame, stickers, outline }), [layout, background, frame, stickers, outline])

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
  const setItems = (id: string): StickerSetItem[] => (sets.find((entry) => entry.id === id)?.items ?? []).map(([shape, token]) => ({ shape, color: cssColor(token) }))
  const applySet = (id: string | null, seed = Math.floor(Math.random() * 2 ** 31), nextLayout = layout) => {
    setSelected(null)
    setStickerSet(id ? { id, seed } : null)
    // A set replaces the previous set's stickers but keeps any added one by one.
    setStickers((all) => [...all.filter((item) => !item.id.startsWith('set-')), ...(id ? arrangeStickerSet(setItems(id), nextLayout, seed) : [])])
  }
  const changeLayout = (next: PhotoLayout) => {
    setLayout(next)
    if (stickerSet) applySet(stickerSet.id, stickerSet.seed, next)
  }
  const addSticker = (shape: StickerShape, token: string) => {
    const item = newSticker(shape, token, stickers.filter((entry) => !entry.id.startsWith('set-')).length, layout)
    setStickers((all) => [...all, item])
    setSelected(item.id)
  }
  const share = async () => {
    if (!url) return
    const blob = await fetch(url).then((response) => response.blob())
    const file = new File([blob], 'smile-for-the-camera.png', { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Smile for the Camera' })
  }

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
                {panel === 'layout' && <div className="compact-options"><button type="button" aria-pressed={layout === 'strip'} onClick={() => changeLayout('strip')}>Classic Strip</button><button type="button" aria-pressed={layout === 'grid'} onClick={() => changeLayout('grid')}>2 × 2 Grid</button></div>}
                {panel === 'filters' && <FilterPicker value={state.filter} amount={state.filterAmount} side={config.filterSide} onChange={(look) => booth.setFilter(look)} onAmount={(amount) => booth.setFilterAmount(amount)} />}
                {panel === 'colors' && <div className="color-controls"><div className="color-swatches">{COLOR_TOKENS.map((token) => { const color = cssColor(token); return <button key={token} type="button" aria-label={`Use ${color}`} aria-pressed={background === color} style={{ background: `var(${token})` }} onClick={() => setBackground(color)} /> })}</div><label>Custom color <input type="color" value={background} onChange={(e) => setBackground(e.currentTarget.value)} /></label><label>HEX <input value={background} pattern="#[0-9a-fA-F]{6}" maxLength={7} onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.currentTarget.value) && setBackground(e.currentTarget.value)} /></label></div>}
                {panel === 'frames' && <div className="frame-controls"><button type="button" className={frame === 'plain' ? 'selected' : ''} onClick={() => setFrame('plain')}>No frame · clean</button><FramePicker value={frame === 'plain' ? 'doodle' : frame} onChange={setFrame} /> <p>{FRAME_LABEL[frame]}</p></div>}
                {panel === 'stickers' && (
                  <div className="sticker-controls">
                    <h2 className="tool-heading">Sticker sets</h2>
                    <p>One tap decorates every photo&apos;s corners and edges.</p>
                    <div className="compact-options sticker-set-row">
                      <button type="button" className="sticker-set" aria-pressed={!stickerSet} onClick={() => applySet(null)}>None</button>
                      {sets.map((entry) => <button key={entry.id} type="button" className="sticker-set" aria-pressed={stickerSet?.id === entry.id} onClick={() => applySet(entry.id)}>{entry.label}</button>)}
                      <button type="button" className="sticker-shuffle" disabled={!stickerSet} onClick={() => stickerSet && applySet(stickerSet.id)}>↻ Shuffle</button>
                    </div>
                    <h2 className="tool-heading">Add one</h2>
                    <div className="compact-options sticker-grid">
                      {SINGLE_STICKERS.map(([shape, label, token]) => <button key={shape} type="button" onClick={() => addSticker(shape, token)}>{label}</button>)}
                    </div>
                    {chosen && (
                      <div className="sticker-properties">
                        <label>Color <input type="color" value={chosen.color} onChange={(e) => updateSticker(chosen.id, { color: e.currentTarget.value })} /></label>
                        <label>Size <input type="range" min="6" max="30" value={Math.round(stickerWidthShare(layout, chosen.size) * 100)} onChange={(e) => updateSticker(chosen.id, { size: stickerSizeFor(layout, Number(e.currentTarget.value) / 100) })} /></label>
                        <button type="button" onClick={() => { setStickers((all) => all.filter((item) => item.id !== chosen.id)); setSelected(null) }}>Remove sticker</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>
          {failed && <p role="alert">The preview could not be rendered. Your originals are still safe.</p>}
          <div className="customize-actions">
            <BackButton label="Back to review" onClick={onBack} />
            <div className="customize-actions-end">
              <button type="button" className="tertiary" onClick={onAgain}>Take another</button>
              {url && typeof navigator.share === 'function' && <button type="button" onClick={share}>Share</button>}
              {url && <a className="button primary" href={url} download={layout === 'grid' ? 'smile-for-the-camera-grid.png' : 'smile-for-the-camera-strip.png'}>Done · Save PNG</a>}
            </div>
          </div>
        </div>
      </Window>
    </main>
  )
}
