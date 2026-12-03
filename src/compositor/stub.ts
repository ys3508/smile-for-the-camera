import type { Img } from '../booth/index.ts'
import { develop } from './develop.ts'
import { drawReceipt } from './receipt.ts'
import { drawCover, drawShade } from './shade.ts'
import type { Compositor, CompositorColors, Depth, FrameSpec, StubDeps } from './types.ts'

function readColors(): CompositorColors {
  const cs = getComputedStyle(document.documentElement)
  const v = (name: string) => cs.getPropertyValue(name).trim()
  return {
    plumBlack: v('--plum-black'),
    paperWarm: v('--paper-warm'),
    greySoft: v('--grey-soft'),
    fontPixel: v('--font-pixel'),
  }
}

export function createStubCompositor(deps: StubDeps): Compositor {
  const makeCanvas = deps.createCanvas ?? (() => document.createElement('canvas'))
  const colors = deps.colors ?? readColors
  return {
    async shade(source: Img, depth: Depth): Promise<Img> {
      const w = source.width || 1
      const h = source.height || 1
      const canvas = makeCanvas()
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) return canvas
      drawCover(ctx, source, w, h)
      drawShade(ctx, makeCanvas, w, h, depth, colors().plumBlack)
      return canvas
    },
    async setMirrorDelay(_ms: number): Promise<void> {},
    async freezeMirror(): Promise<void> {},
    async unfreezeMirror(): Promise<void> {},
    develop: (frames: readonly FrameSpec[]) => develop(deps.buildStrip, frames),
    async receipt(lines: readonly string[]): Promise<Img> {
      return drawReceipt(makeCanvas(), lines, colors())
    },
  }
}
