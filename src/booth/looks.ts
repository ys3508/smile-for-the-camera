import curationSource from '../../curation/looks.json?raw'
import { defaultAdjustments } from '../../vendor/photoditor/adjustments/defaults.ts'
import { applyPreset } from '../../vendor/photoditor/adjustments/merge.ts'
import {
  EFFECT_DEFINITIONS,
  defaultEffectSettings,
} from '../../vendor/photoditor/effects/catalog.ts'
import type { EffectDefinition } from '../../vendor/photoditor/effects/catalog.ts'
import { FILTER_CATALOG } from '../../vendor/photoditor/filters/catalog.ts'
import { buildRecipeLut } from '../../vendor/photoditor/filters/lutRecipes.ts'
import type { FilterDefinition } from '../../vendor/photoditor/filters/types.ts'
import { Renderer } from '../../vendor/photoditor/render/renderer.ts'
import type { RenderState } from '../../vendor/photoditor/render/types.ts'

export type Look = 'none' | `filter:${string}` | `effect:${string}`
export type LookSide = 'sweet' | 'other'

export interface LookCategory {
  readonly id: string
  readonly label: string
  readonly recommended: boolean
  readonly looks: readonly Look[]
}

interface Curation {
  readonly labels: Readonly<Record<string, string>>
  readonly categories: Readonly<Record<string, readonly Look[]>>
  readonly sides: Readonly<Record<LookSide, {
    readonly recommendedLabel: string
    readonly recommended: readonly Look[]
    readonly order: readonly string[]
  }>>
}

interface CachedRenderer {
  readonly canvas: HTMLCanvasElement
  readonly renderer: Renderer
}

const curation = JSON.parse(curationSource) as Curation
const filters = new Map<string, FilterDefinition>(FILTER_CATALOG.map((filter) => [filter.id, filter]))
const effects = new Map<string, EffectDefinition>(EFFECT_DEFINITIONS.map((effect) => [effect.id, effect]))
const renderers = new Map<string, CachedRenderer>()
let support: boolean | undefined

function filterId(look: Look): string {
  return look.slice('filter:'.length)
}

function effectId(look: Look): string {
  return look.slice('effect:'.length)
}

function filterFor(look: Look): FilterDefinition {
  const filter = filters.get(filterId(look))
  if (!filter) throw new RangeError(`Unknown look ${look}`)
  return filter
}

function effectFor(look: Look): EffectDefinition {
  const effect = effects.get(effectId(look))
  if (!effect) throw new RangeError(`Unknown look ${look}`)
  return effect
}

export function isLook(value: string): value is Look {
  if (value === 'none') return true
  if (value.startsWith('filter:')) return filters.has(value.slice('filter:'.length))
  if (value.startsWith('effect:')) return effects.has(value.slice('effect:'.length))
  return false
}

function assertLook(look: Look): void {
  if (!isLook(look)) throw new RangeError(`Unknown look ${look}`)
}

function stateFor(look: Look, intensity: number): RenderState {
  if (look.startsWith('filter:')) {
    const filter = filterFor(look)
    const adjustments = applyPreset(defaultAdjustments(), filter.preset, intensity)
    const lut = filter.lut ? buildRecipeLut(filter.lut) : null
    if (lut) adjustments.lut.intensity = intensity * 100
    return { adjustments, lut, effect: null, portrait: null }
  }

  const effect = effectFor(look)
  const settings = defaultEffectSettings(effect.id)
  settings.amount *= intensity
  return {
    adjustments: defaultAdjustments(),
    lut: null,
    effect: settings,
    portrait: null,
  }
}

function rendererFor(width: number, height: number): CachedRenderer {
  const key = `${width}x${height}`
  const cached = renderers.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const renderer = new Renderer(canvas)
  const entry = { canvas, renderer }
  renderers.set(key, entry)
  return entry
}

export function lookSupport(): boolean {
  if (support !== undefined) return support
  if (typeof document === 'undefined') return false
  try {
    support = Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    support = false
  }
  return support
}

export function applyLook(canvas: HTMLCanvasElement, look: Look, intensity = 1): void {
  const amount = Number.isFinite(intensity) ? Math.max(0, Math.min(1, intensity)) : 1
  if (look === 'none' || amount === 0 || !canvas.width || !canvas.height || !lookSupport()) return
  assertLook(look)
  const context = canvas.getContext('2d')
  if (!context) return

  try {
    const entry = rendererFor(canvas.width, canvas.height)
    entry.renderer.setSource(canvas)
    entry.renderer.render(stateFor(look, amount))
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.drawImage(entry.canvas, 0, 0, canvas.width, canvas.height)
  } catch {
    support = false
  }
}

export function lookLabel(look: Look): string {
  if (look === 'none') return 'Original'
  if (look.startsWith('filter:')) {
    const filter = filterFor(look)
    return curation.labels[filter.id] ?? filter.name
  }
  return effectFor(look).name
}

export function lookCategories(side: LookSide): readonly LookCategory[] {
  const sideCuration = curation.sides[side]
  const categories: LookCategory[] = []

  const unique = (curated: readonly Look[]): Look[] => {
    const seen = new Set<Look>()
    return curated.filter((look) => {
      assertLook(look)
      if (seen.has(look)) return false
      seen.add(look)
      return true
    })
  }

  categories.push({
    id: `recommended:${side}`,
    label: sideCuration.recommendedLabel,
    recommended: true,
    looks: unique(sideCuration.recommended),
  })

  for (const categoryName of sideCuration.order) {
    const curated = curation.categories[categoryName]
    if (!curated) throw new RangeError(`Unknown look category ${categoryName}`)
    categories.push({
      id: categoryName,
      label: categoryName,
      recommended: false,
      looks: unique(curated),
    })
  }

  return categories
}

export function disposeLookRenderers(): void {
  for (const { renderer } of renderers.values()) renderer.dispose()
  renderers.clear()
  support = undefined
}
