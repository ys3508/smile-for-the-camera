import fc from 'fast-check'
import { describe, expect, it, vi } from 'vitest'
import { createStubCompositor } from './stub.ts'
import type { CompositorColors } from './types.ts'

const colors: CompositorColors = { plumBlack: 'plum', paperWarm: 'paper', greySoft: 'grey', fontPixel: 'pixel' }

interface Call {
  fn: string
  args: unknown[]
}

function mockCanvas() {
  const calls: Call[] = []
  const canvas = { width: 0, height: 0 } as unknown as HTMLCanvasElement
  const ctx = new Proxy(
    {
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    } as Record<string, unknown>,
    {
      get(target, prop: string) {
        if (prop in target) return target[prop]
        return (...args: unknown[]) => {
          calls.push({ fn: prop, args })
        }
      },
      set(target, prop: string, value) {
        target[prop] = value
        calls.push({ fn: `set:${prop}`, args: [value] })
        return true
      },
    },
  )
  ;(canvas as unknown as { getContext: () => unknown }).getContext = () => ctx
  return { canvas, calls }
}

function setup() {
  const made: ReturnType<typeof mockCanvas>[] = []
  const createCanvas = () => {
    const m = mockCanvas()
    made.push(m)
    return m.canvas
  }
  const blob = new Blob(['strip'])
  const buildStrip = vi.fn(async () => blob)
  const comp = createStubCompositor({ buildStrip, colors: () => colors, createCanvas })
  return { comp, made, buildStrip, blob }
}

describe('stub compositor', () => {
  it('mirror operations resolve without error', async () => {
    const { comp } = setup()
    await expect(comp.setMirrorDelay(350)).resolves.toBeUndefined()
    await expect(comp.freezeMirror()).resolves.toBeUndefined()
    await expect(comp.unfreezeMirror()).resolves.toBeUndefined()
  })

  it('develop calls buildStrip and returns its blob', async () => {
    const { comp, buildStrip, blob } = setup()
    const out = await comp.develop([{ shade: 1 }, { shade: 2 }, { shade: 3, pose: 'own' }, { shade: null }])
    expect(buildStrip).toHaveBeenCalledTimes(1)
    expect(out).toBe(blob)
  })

  it('receipt draws a 360 x 420 canvas with every line', async () => {
    const { comp, made } = setup()
    const lines = ['Booth No. 4', 'PARTICIPANTS: 2', 'PHOTOS TAKEN: 5', 'see you again']
    const img = (await comp.receipt(lines)) as HTMLCanvasElement
    expect(img.width).toBe(360)
    expect(img.height).toBe(420)
    const texts = made[0].calls.filter((c) => c.fn === 'fillText').map((c) => c.args[0])
    expect(texts).toEqual(lines)
    expect(made[0].calls.filter((c) => c.fn === 'stroke')).toHaveLength(2)
  })

  it('shade keeps the source size, draws a plum circle, and never uses ctx.filter', async () => {
    const { comp, made } = setup()
    const source = { width: 80, height: 60 } as unknown as HTMLCanvasElement
    const img = (await comp.shade(source, 2)) as HTMLCanvasElement
    expect([img.width, img.height]).toEqual([80, 60])
    const all = made.flatMap((m) => m.calls)
    expect(all.some((c) => c.fn === 'set:fillStyle' && c.args[0] === 'plum')).toBe(true)
    expect(all.some((c) => c.fn === 'arc')).toBe(true)
    expect(all.some((c) => c.fn === 'set:filter')).toBe(false)
  })

  it('shade position and size depend on depth only', async () => {
    const arcs = async (depth: 1 | 2 | 3) => {
      const { comp, made } = setup()
      await comp.shade({ width: 80, height: 60 } as unknown as HTMLCanvasElement, depth)
      return made.flatMap((m) => m.calls).filter((c) => c.fn === 'arc')[0].args
    }
    expect(await arcs(2)).toEqual(await arcs(2))
    expect((await arcs(3))[2] as number).toBeGreaterThan((await arcs(1))[2] as number)
  })
})

describe('shade depth property', () => {
  // Feature: horror-director, Property 34: Shade size increases monotonically with depth and is deterministic
  // **Validates: Requirements 13.5, 15.5**
  it('is deterministic per (source, depth) and its radius strictly grows from depth 1 to 2 to 3', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 16, max: 120 }), fc.integer({ min: 16, max: 120 }), async (w, h) => {
        const source = { width: w, height: h } as unknown as HTMLCanvasElement
        const run = async (depth: 1 | 2 | 3) => {
          const { comp, made } = setup()
          await comp.shade(source, depth)
          return made.flatMap((m) => m.calls).map((c) => JSON.stringify([c.fn, c.args]))
        }
        const radius = (calls: string[]) => {
          const arc = calls.map((c) => JSON.parse(c) as [string, number[]]).find(([fn]) => fn === 'arc')
          return arc![1][2]
        }
        const d1 = await run(1)
        const d2 = await run(2)
        const d3 = await run(3)
        expect(await run(1)).toEqual(d1)
        expect(await run(2)).toEqual(d2)
        expect(await run(3)).toEqual(d3)
        expect(radius(d1)).toBeLessThan(radius(d2))
        expect(radius(d2)).toBeLessThan(radius(d3))
      }),
      { numRuns: 100 },
    )
  }, 30000)
})
