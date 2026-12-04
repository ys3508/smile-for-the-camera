import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import sampleUrl from '../../vendor/photoditor/sample.jpg?url'
import { defaultAdjustments } from '../../vendor/photoditor/adjustments/defaults.ts'
import { applyPreset } from '../../vendor/photoditor/adjustments/merge.ts'
import {
  EFFECT_DEFINITIONS,
  defaultEffectSettings,
} from '../../vendor/photoditor/effects/catalog.ts'
import type { EffectDefinition } from '../../vendor/photoditor/effects/catalog.ts'
import {
  FILTER_CATALOG,
  FILTER_CATEGORIES,
} from '../../vendor/photoditor/filters/catalog.ts'
import type { FilterDefinition } from '../../vendor/photoditor/filters/types.ts'
import { buildRecipeLut } from '../../vendor/photoditor/filters/lutRecipes.ts'
import { Renderer } from '../../vendor/photoditor/render/renderer.ts'
import type { RenderState } from '../../vendor/photoditor/render/types.ts'
import '../ui/theme.css'
import './filter-lab.css'

type FavoriteSide = 'sweet' | 'other'
type ItemKind = 'filter' | 'effect'

interface LabItem {
  key: string
  id: string
  name: string
  kind: ItemKind
  category: string
  filter?: FilterDefinition
  effect?: EffectDefinition
}

interface Favorite {
  id: string
  name: string
  kind: ItemKind
  side: FavoriteSide
  intensity: number
}

const FAVORITES_KEY = 'smile-filter-lab-favorites-v1'

const FILTER_ITEMS: readonly LabItem[] = FILTER_CATALOG.map((filter) => ({
  key: `filter:${filter.id}`,
  id: filter.id,
  name: filter.name,
  kind: 'filter',
  category: filter.category,
  filter,
}))

const EFFECT_ITEMS: readonly LabItem[] = EFFECT_DEFINITIONS.map((effect) => ({
  key: `effect:${effect.id}`,
  id: effect.id,
  name: effect.name,
  kind: 'effect',
  category: 'Effects',
  effect,
}))

const ALL_ITEMS: readonly LabItem[] = [...FILTER_ITEMS, ...EFFECT_ITEMS]
const ITEM_BY_KEY = new Map(ALL_ITEMS.map((item) => [item.key, item]))
const TABS: readonly string[] = ['All', ...FILTER_CATEGORIES, 'Effects', 'Favorites']

function defaultIntensity(item: LabItem): number {
  return item.effect?.defaultAmount ?? 100
}

function renderState(item: LabItem, intensity: number): RenderState {
  if (item.kind === 'filter' && item.filter) {
    const adjustments = applyPreset(defaultAdjustments(), item.filter.preset, intensity / 100)
    const lut = item.filter.lut ? buildRecipeLut(item.filter.lut) : null
    if (lut) adjustments.lut.intensity = intensity
    return { adjustments, lut, effect: null, portrait: null }
  }

  const effect = defaultEffectSettings(item.effect!.id)
  effect.amount = intensity
  return {
    adjustments: defaultAdjustments(),
    lut: null,
    effect,
    portrait: null,
  }
}

function loadFavorites(): Record<string, Favorite> {
  try {
    const parsed = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '{}') as Record<string, Favorite>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function FilterLab() {
  const workCanvas = useRef<HTMLCanvasElement>(null)
  const previewCanvas = useRef<HTMLCanvasElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const upload = useRef<HTMLInputElement>(null)
  const renderer = useRef<Renderer | null>(null)
  const staticSource = useRef<HTMLCanvasElement | null>(null)
  const liveSource = useRef<HTMLCanvasElement | null>(null)
  const thumbnailCanvases = useRef(new Map<string, HTMLCanvasElement>())
  const stream = useRef<MediaStream | null>(null)
  const liveFrame = useRef(0)
  const objectUrl = useRef<string | null>(null)

  const [rendererReady, setRendererReady] = useState(false)
  const [sourceUrl, setSourceUrl] = useState(sampleUrl)
  const [sourceVersion, setSourceVersion] = useState(0)
  const [activeTab, setActiveTab] = useState('All')
  const [selectedKey, setSelectedKey] = useState(ALL_ITEMS[0]!.key)
  const [intensity, setIntensity] = useState(defaultIntensity(ALL_ITEMS[0]!))
  const [favorites, setFavorites] = useState<Record<string, Favorite>>(loadFavorites)
  const [live, setLive] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [status, setStatus] = useState('Starting WebGL2 renderer…')

  const selectedKeyRef = useRef(selectedKey)
  const intensityRef = useRef(intensity)
  useEffect(() => {
    selectedKeyRef.current = selectedKey
  }, [selectedKey])
  useEffect(() => {
    intensityRef.current = intensity
  }, [intensity])

  const visibleItems = useMemo(() => {
    if (activeTab === 'All') return ALL_ITEMS
    if (activeTab === 'Effects') return EFFECT_ITEMS
    if (activeTab === 'Favorites') return ALL_ITEMS.filter((item) => favorites[item.key])
    return FILTER_ITEMS.filter((item) => item.category === activeTab)
  }, [activeTab, favorites])

  const exported = useMemo(
    () =>
      JSON.stringify(
        Object.values(favorites).map(({ id, name, kind, side, intensity: savedIntensity }) => ({
          id,
          name,
          kind,
          side,
          intensity: savedIntensity,
        })),
        null,
        2,
      ),
    [favorites],
  )

  const drawResult = (target: HTMLCanvasElement, item: LabItem, amount: number) => {
    const activeRenderer = renderer.current
    if (!activeRenderer) return
    activeRenderer.render(renderState(item, amount))
    const context = target.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, target.width, target.height)
    context.drawImage(workCanvas.current!, 0, 0, target.width, target.height)
  }

  const drawSelectedStatic = () => {
    const activeRenderer = renderer.current
    const source = staticSource.current
    const target = previewCanvas.current
    const item = ITEM_BY_KEY.get(selectedKeyRef.current)
    if (!activeRenderer || !source || !target || !item) return
    activeRenderer.setSource(source)
    drawResult(target, item, intensityRef.current)
  }

  const stopLive = () => {
    cancelAnimationFrame(liveFrame.current)
    liveFrame.current = 0
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    if (video.current) video.current.srcObject = null
    setLive(false)
    drawSelectedStatic()
  }

  useEffect(() => {
    if (!import.meta.env.DEV || !workCanvas.current) return
    try {
      renderer.current = new Renderer(workCanvas.current)
      setRendererReady(true)
      setStatus('Loading portrait…')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'WebGL2 is unavailable.')
    }
    return () => {
      cancelAnimationFrame(liveFrame.current)
      stream.current?.getTracks().forEach((track) => track.stop())
      renderer.current?.dispose()
      renderer.current = null
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    }
  }, [])

  useEffect(() => {
    if (!rendererReady) return
    let cancelled = false
    const image = new Image()
    image.onload = () => {
      if (cancelled || !renderer.current) return
      const maxWidth = 320
      const scale = Math.min(1, maxWidth / image.naturalWidth)
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
      staticSource.current = canvas
      renderer.current.setSource(canvas)
      setSourceVersion((version) => version + 1)
      setStatus('Rendering gallery…')
    }
    image.onerror = () => setStatus('Could not load the selected image.')
    image.src = sourceUrl
    return () => {
      cancelled = true
      image.src = ''
    }
  }, [rendererReady, sourceUrl])

  useEffect(() => {
    if (!sourceVersion || live) return
    let cancelled = false
    const generate = async () => {
      const activeRenderer = renderer.current
      const source = staticSource.current
      if (!activeRenderer || !source) return
      activeRenderer.setSource(source)
      let completed = 0
      for (const item of visibleItems) {
        if (cancelled) return
        const target = thumbnailCanvases.current.get(item.key)
        if (target) drawResult(target, item, defaultIntensity(item))
        completed++
        if (completed % 4 === 0) {
          setStatus(`Rendering ${completed} / ${visibleItems.length}…`)
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        }
      }
      if (!cancelled) {
        setStatus(`${FILTER_CATALOG.length} filters · ${EFFECT_DEFINITIONS.length} effects`)
        drawSelectedStatic()
      }
    }
    generate().catch((error) => setStatus(error instanceof Error ? error.message : 'Rendering failed.'))
    return () => {
      cancelled = true
    }
  }, [sourceVersion, activeTab, visibleItems, live])

  useEffect(() => {
    if (!rendererReady || !sourceVersion || live) return
    drawSelectedStatic()
  }, [rendererReady, sourceVersion, selectedKey, intensity, live])

  useEffect(() => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
  }, [favorites])

  const selectItem = (item: LabItem) => {
    setSelectedKey(item.key)
    setIntensity(favorites[item.key]?.intensity ?? defaultIntensity(item))
  }

  const changeIntensity = (value: number) => {
    setIntensity(value)
    setFavorites((current) => {
      const favorite = current[selectedKey]
      return favorite
        ? { ...current, [selectedKey]: { ...favorite, intensity: value } }
        : current
    })
  }

  const toggleFavorite = (item: LabItem) => {
    setFavorites((current) => {
      if (current[item.key]) {
        const next = { ...current }
        delete next[item.key]
        return next
      }
      return {
        ...current,
        [item.key]: {
          id: item.id,
          name: item.name,
          kind: item.kind,
          side: 'sweet',
          intensity: item.key === selectedKey ? intensity : defaultIntensity(item),
        },
      }
    })
  }

  const assignSide = (key: string, side: FavoriteSide) => {
    setFavorites((current) => ({
      ...current,
      [key]: { ...current[key]!, side },
    }))
  }

  const chooseUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    if (!file) return
    stopLive()
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    objectUrl.current = URL.createObjectURL(file)
    setSourceUrl(objectUrl.current)
    event.currentTarget.value = ''
  }

  const toggleLive = async () => {
    if (live) {
      stopLive()
      return
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      if (!video.current) {
        media.getTracks().forEach((track) => track.stop())
        return
      }
      stream.current = media
      video.current.srcObject = media
      await video.current.play()
      setLive(true)

      const frame = () => {
        const activeRenderer = renderer.current
        const sourceVideo = video.current
        const target = previewCanvas.current
        const item = ITEM_BY_KEY.get(selectedKeyRef.current)
        if (!activeRenderer || !sourceVideo || !target || !item || !stream.current) return
        if (sourceVideo.readyState >= 2) {
          const source = liveSource.current ?? document.createElement('canvas')
          liveSource.current = source
          const liveWidth = 480
          const videoRatio = sourceVideo.videoWidth
            ? sourceVideo.videoHeight / sourceVideo.videoWidth
            : 0.75
          const liveHeight = Math.max(1, Math.round(videoRatio * liveWidth))
          if (source.width !== liveWidth || source.height !== liveHeight) {
            source.width = liveWidth
            source.height = liveHeight
          }
          source.getContext('2d')?.drawImage(sourceVideo, 0, 0, source.width, source.height)
          activeRenderer.setSource(source)
          drawResult(target, item, intensityRef.current)
        }
        liveFrame.current = requestAnimationFrame(frame)
      }
      liveFrame.current = requestAnimationFrame(frame)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Camera access failed.')
      stopLive()
    }
  }

  const copyExport = async () => {
    try {
      await navigator.clipboard.writeText(exported)
      setStatus('Favorites JSON copied.')
    } catch {
      setStatus('Select the JSON and copy it manually.')
    }
  }

  if (!import.meta.env.DEV) return null

  return (
    <main className="filter-lab">
      <header className="lab-header">
        <div>
          <p className="lab-kicker">DEV ONLY · PHOTODITOR BUDDY</p>
          <h1>Filter Lab</h1>
          <p>{status}</p>
        </div>
        <div className="lab-actions">
          <input ref={upload} type="file" accept="image/*" hidden onChange={chooseUpload} />
          <button type="button" onClick={() => upload.current?.click()}>Upload</button>
          <button type="button" aria-pressed={live} onClick={toggleLive}>
            {live ? 'Stop camera' : 'Live camera'}
          </button>
          <button type="button" onClick={() => setExportOpen((open) => !open)}>Export</button>
        </div>
      </header>

      <section className="lab-preview-panel" aria-label="Selected look preview">
        <canvas ref={previewCanvas} width={720} height={480} />
        <video ref={video} muted playsInline className="lab-video" />
        <div className="lab-selected-copy">
          <strong>{ITEM_BY_KEY.get(selectedKey)?.name}</strong>
          <span>{ITEM_BY_KEY.get(selectedKey)?.kind}</span>
        </div>
        <label className="lab-intensity">
          <span>Intensity {intensity}</span>
          <input
            type="range"
            min="0"
            max="100"
            value={intensity}
            onChange={(event) => changeIntensity(Number(event.currentTarget.value))}
          />
        </label>
      </section>

      {exportOpen && (
        <section className="lab-export" aria-label="Favorite export">
          <textarea readOnly value={exported} aria-label="Favorites JSON" />
          <button type="button" onClick={copyExport}>Copy JSON</button>
        </section>
      )}

      <nav className="lab-tabs" aria-label="Filter categories">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      <section className="lab-grid" aria-label={`${activeTab} thumbnails`}>
        {visibleItems.map((item) => {
          const favorite = favorites[item.key]
          return (
            <article key={item.key} className={item.key === selectedKey ? 'lab-card selected' : 'lab-card'}>
              <button type="button" className="lab-card-main" onClick={() => selectItem(item)}>
                <canvas
                  ref={(canvas) => {
                    if (canvas) thumbnailCanvases.current.set(item.key, canvas)
                    else thumbnailCanvases.current.delete(item.key)
                  }}
                  width={144}
                  height={96}
                  aria-hidden="true"
                />
                <span>{item.name}</span>
                <small>{item.category}</small>
              </button>
              <div className="lab-card-controls">
                <button
                  type="button"
                  className="lab-star"
                  aria-label={`${favorite ? 'Remove' : 'Add'} ${item.name} ${favorite ? 'from' : 'to'} favorites`}
                  aria-pressed={Boolean(favorite)}
                  onClick={() => toggleFavorite(item)}
                >
                  {favorite ? '★' : '☆'}
                </button>
                {favorite && (
                  <select
                    value={favorite.side}
                    aria-label={`${item.name} side`}
                    onChange={(event) => assignSide(item.key, event.currentTarget.value as FavoriteSide)}
                  >
                    <option value="sweet">Sweet</option>
                    <option value="other">Other</option>
                  </select>
                )}
              </div>
            </article>
          )
        })}
      </section>

      <canvas ref={workCanvas} className="lab-render-canvas" aria-hidden="true" />
    </main>
  )
}

const root = document.getElementById('filter-lab-root')
if (root && import.meta.env.DEV) createRoot(root).render(<FilterLab />)
