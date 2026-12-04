import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import curationSource from '../../curation/looks.json?raw'

const rendererMock = vi.hoisted(() => ({
  instances: [] as Array<{
    canvas: HTMLCanvasElement
    setSource: ReturnType<typeof vi.fn>
    render: ReturnType<typeof vi.fn>
    dispose: ReturnType<typeof vi.fn>
  }>,
}))

vi.mock('../../vendor/photoditor/render/renderer.ts', () => ({
  Renderer: class Renderer {
    canvas: HTMLCanvasElement
    setSource = vi.fn()
    render = vi.fn()
    dispose = vi.fn()

    constructor(canvas: HTMLCanvasElement) {
      this.canvas = canvas
      rendererMock.instances.push(this)
    }
  },
}))

import {
  applyLook,
  disposeLookRenderers,
  lookCategories,
  lookLabel,
} from './looks.ts'

const curation = JSON.parse(curationSource) as {
  sides: Record<'sweet' | 'other', { recommendedLabel: string; order: string[] }>
}

describe('Photoditor looks wrapper', () => {
  beforeEach(() => {
    disposeLookRenderers()
    rendererMock.instances.length = 0
  })

  afterEach(() => {
    disposeLookRenderers()
    vi.restoreAllMocks()
  })

  it('uses curated label overrides without changing unaffected names', () => {
    expect(lookLabel('filter:film-portra-160')).toBe('Soft Neg 160')
    expect(lookLabel('filter:vintage-polaroid')).toBe('Instant Print')
    expect(lookLabel('filter:portrait-natural-skin')).toBe('Natural Skin')
    expect(lookLabel('effect:glow')).toBe('Soft Glow')
    expect(lookLabel('none')).toBe('Original')
  })

  it.each(['sweet', 'other'] as const)('uses the curated category order for %s', (side) => {
    expect(lookCategories(side).map((category) => category.label)).toEqual([
      curation.sides[side].recommendedLabel,
      ...curation.sides[side].order,
    ])
  })

  it.each(['sweet', 'other'] as const)('contains no duplicate looks in regular %s categories', (side) => {
    const looks = lookCategories(side)
      .filter((category) => !category.recommended)
      .flatMap((category) => category.looks)
    expect(looks.length).toBeGreaterThan(0)
    expect(new Set(looks).size).toBe(looks.length)
  })

  it('keeps experimental effect groups exclusive to Other Side', () => {
    const sweet = lookCategories('sweet').map((category) => category.label)
    const other = lookCategories('other').map((category) => category.label)
    for (const label of ['Strange', 'Print & Sketch', 'Glitch & Screen']) {
      expect(sweet).not.toContain(label)
      expect(other).toContain(label)
    }
  })

  it.each(['sweet', 'other'] as const)('keeps recommended %s looks in their regular categories', (side) => {
    const categories = lookCategories(side)
    const recommended = categories.find((category) => category.recommended)!
    const regular = new Set(
      categories
        .filter((category) => !category.recommended)
        .flatMap((category) => category.looks),
    )
    for (const look of recommended.looks) expect(regular.has(look)).toBe(true)
  })

  it('leaves Original untouched without creating a renderer', () => {
    const getContext = vi.fn(() => {
      throw new Error('Original must not access the canvas context')
    })
    const canvas = { width: 8, height: 6, getContext } as unknown as HTMLCanvasElement
    applyLook(canvas, 'none', 1)
    expect(getContext).not.toHaveBeenCalled()
    expect(rendererMock.instances).toHaveLength(0)
  })

  it('uses a mocked Renderer and reuses it for canvases of the same size', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      ((contextId: string) => (contextId === 'webgl2' ? {} : null)) as never,
    )
    const context = { clearRect: vi.fn(), drawImage: vi.fn() }
    const canvas = {
      width: 8,
      height: 6,
      getContext: vi.fn((contextId: string) => (contextId === '2d' ? context : null)),
    } as unknown as HTMLCanvasElement

    applyLook(canvas, 'filter:portrait-natural-skin', 0.5)
    applyLook(canvas, 'effect:glow', 0.5)

    expect(rendererMock.instances).toHaveLength(1)
    expect(rendererMock.instances[0].setSource).toHaveBeenCalledTimes(2)
    expect(rendererMock.instances[0].render).toHaveBeenCalledTimes(2)
    expect(context.drawImage).toHaveBeenCalledTimes(2)
  })
})
