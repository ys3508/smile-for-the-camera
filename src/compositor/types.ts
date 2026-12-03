import type { Img } from '../booth/index.ts'

export type Depth = 1 | 2 | 3

/** Mirrors the Director's FrameSpec by shape. Declared here so the compositor never imports the director. */
export interface FrameSpec {
  shade: 1 | 2 | 3 | null
  pose?: 'own'
}

export interface Compositor {
  /** The source photo with the shade composited in, depth 1 (far corner) to 3 (right behind). */
  shade(source: Img, depth: Depth): Promise<Img>
  setMirrorDelay(ms: number): Promise<void>
  freezeMirror(): Promise<void>
  unfreezeMirror(): Promise<void>
  /** Develops the strip from the Booth's current print images. Returns the strip PNG. */
  develop(frames: readonly FrameSpec[]): Promise<Blob>
  /** Returns the receipt image. */
  receipt(lines: readonly string[]): Promise<Img>
}

/** Canvas colors and font read from theme.css variables. */
export interface CompositorColors {
  plumBlack: string
  paperWarm: string
  greySoft: string
  fontPixel: string
}

export interface StubDeps {
  buildStrip: () => Promise<Blob>
  /** Default reads `--plum-black`, `--paper-warm`, `--grey-soft` and `--font-pixel` from the document root. */
  colors?: () => CompositorColors
  createCanvas?: () => HTMLCanvasElement
}
