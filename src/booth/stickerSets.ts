import { compositionCells, compositionSize } from './composition.ts'
import type { PhotoLayout, PlacedSticker, StickerShape } from './composition.ts'

/** Default sticker width as a share of the photo's width (spec: 10–14%, never over 20% by default). */
export const STICKER_DEFAULT_WIDTH = 0.12
export const STICKER_MIN_WIDTH = 0.1
export const STICKER_MAX_WIDTH = 0.14

/** One sticker in a set: a shape from the existing artwork and its colour. */
export interface StickerSetItem {
  shape: StickerShape
  color: string
}

/**
 * Anchor points inside one photo, in photo-relative coordinates: four corners and four edge midpoints.
 * Every anchor keeps a default-size sticker outside the photo's centre 60% (0.2–0.8 on both axes).
 */
const ANCHORS: readonly (readonly [number, number])[] = [
  [0.09, 0.11], [0.91, 0.11], [0.09, 0.89], [0.91, 0.89],
  [0.5, 0.09], [0.5, 0.91], [0.07, 0.5], [0.93, 0.5],
]

/** Small deterministic PRNG so a seed always gives the same arrangement (preview and PNG share it). */
export function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Converts a width share of the photo into the composition's `size` (a radius over the shorter canvas side). */
export function stickerSizeFor(layout: PhotoLayout, widthShare: number) {
  const { width, height } = compositionSize(layout)
  const cell = compositionCells(layout)[0]!
  return (widthShare * cell.w) / 2 / Math.min(width, height)
}

/** The inverse of stickerSizeFor: the sticker's width as a share of the photo's width. */
export function stickerWidthShare(layout: PhotoLayout, size: number) {
  const { width, height } = compositionSize(layout)
  const cell = compositionCells(layout)[0]!
  return (size * 2 * Math.min(width, height)) / cell.w
}

function place(layout: PhotoLayout, photo: number, px: number, py: number) {
  const { width, height } = compositionSize(layout)
  const cell = compositionCells(layout)[photo % 4]!
  return { x: (cell.x + px * cell.w) / width, y: (cell.y + py * cell.h) / height }
}

/**
 * Decorates all four photos at once: 3–5 stickers per photo on corners and edges only,
 * rotated between -15° and 15°, sized 10–14% of the photo width, slightly different per photo.
 */
export function arrangeStickerSet(items: readonly StickerSetItem[], layout: PhotoLayout, seed: number): PlacedSticker[] {
  if (!items.length) return []
  const random = seededRandom(seed)
  const placed: PlacedSticker[] = []
  for (let photo = 0; photo < 4; photo++) {
    const count = 3 + Math.floor(random() * 3)
    const anchors = [...ANCHORS.keys()]
    for (let i = anchors.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[anchors[i], anchors[j]] = [anchors[j]!, anchors[i]!]
    }
    const offset = Math.floor(random() * items.length)
    for (let k = 0; k < count; k++) {
      const [ax, ay] = ANCHORS[anchors[k]!]!
      // Jitter only along the edge, never toward the centre.
      const along = (random() - 0.5) * 0.06
      const px = ax === 0.5 ? ax + along * 2 : ax
      const py = ax === 0.5 ? ay : ay + (ay === 0.5 ? along * 2 : along * 0.5)
      const item = items[(offset + k) % items.length]!
      const share = STICKER_MIN_WIDTH + random() * (STICKER_MAX_WIDTH - STICKER_MIN_WIDTH)
      placed.push({
        id: `set-${seed}-${photo}-${k}`,
        shape: item.shape,
        color: item.color,
        ...place(layout, photo, px, py),
        size: stickerSizeFor(layout, share),
        rotation: Math.round((random() * 30 - 15) * 10) / 10,
      })
    }
  }
  return placed
}

/** Where a single sticker added from the grid goes: the next free edge or corner, cycling through the photos. */
export function edgeSpot(layout: PhotoLayout, index: number) {
  const [px, py] = ANCHORS[Math.floor(index / 4) % ANCHORS.length]!
  return place(layout, index % 4, px, py)
}
