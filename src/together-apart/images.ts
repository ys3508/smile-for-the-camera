import { applyLook } from '../booth/index.ts'
import type { BoothState, Img, Look } from '../booth/index.ts'
import { canvasToPng, composeStrip, coverRect } from '../booth/strip.ts'
import { readPalette } from '../booth/palette.ts'
import { MAX_PHOTO_BYTES } from './types.ts'

const PHOTO_W = 500
const PHOTO_H = 340

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Photo export failed.'))), type, quality)
  })
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Photo could not be read.'))
    reader.onload = () => resolve(String(reader.result))
    reader.readAsDataURL(blob)
  })
}

export async function dataUrlToBlob(value: string): Promise<Blob> {
  const match = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(value)
  if (!match) throw new Error('The invitation contains an invalid photo.')
  const binary = atob(match[2])
  if (binary.length > MAX_PHOTO_BYTES) throw new Error('An invitation photo is too large.')
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: match[1] })
}

async function decodeImage(value: string): Promise<ImageBitmap> {
  const blob = await dataUrlToBlob(value)
  return createImageBitmap(blob)
}

async function renderPhoto(image: Img, filter: Look, amount: number): Promise<string> {
  const canvas = Object.assign(document.createElement('canvas'), { width: PHOTO_W, height: PHOTO_H })
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas is unavailable.')
  const crop = coverRect(image.width, image.height, PHOTO_W, PHOTO_H)
  ctx.drawImage(image, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, PHOTO_W, PHOTO_H)
  if (filter !== 'none') applyLook(canvas, filter, amount)
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.86)
  canvas.width = 0
  canvas.height = 0
  if (blob.size > MAX_PHOTO_BYTES) throw new Error('A photo is too large to share.')
  return blobToDataUrl(blob)
}

export async function prepareParticipantPhotos(state: BoothState): Promise<[string, string, string, string]> {
  if (state.shots.length !== 4) throw new Error('Take all four photos first.')
  const rendered = await Promise.all(
    state.shots.map((shot) => renderPhoto(shot.print, state.filter, state.filterAmount)),
  )
  return rendered as [string, string, string, string]
}

export async function buildSharedStrip(
  first: readonly string[],
  second: readonly string[],
  frame: BoothState['frame'],
  now = new Date(),
): Promise<Blob> {
  if (first.length !== 4 || second.length !== 4) throw new Error('Both people need four photos.')
  const decoded = await Promise.all([...first, ...second].map(decodeImage))
  const rows: HTMLCanvasElement[] = []
  try {
    for (let i = 0; i < 4; i++) {
      const row = Object.assign(document.createElement('canvas'), { width: PHOTO_W, height: PHOTO_H })
      const ctx = row.getContext('2d')
      if (!ctx) throw new Error('Canvas is unavailable.')
      ctx.drawImage(decoded[i], 0, 0, PHOTO_W / 2, PHOTO_H, 0, 0, PHOTO_W / 2, PHOTO_H)
      ctx.drawImage(decoded[i + 4], PHOTO_W / 2, 0, PHOTO_W / 2, PHOTO_H, PHOTO_W / 2, 0, PHOTO_W / 2, PHOTO_H)
      rows.push(row)
    }
    const strip = composeStrip({ prints: rows, frame, filter: 'none', date: now, palette: readPalette() })
    try {
      return await canvasToPng(strip)
    } finally {
      strip.width = 0
      strip.height = 0
    }
  } finally {
    decoded.forEach((image) => image.close?.())
    rows.forEach((row) => {
      row.width = 0
      row.height = 0
    })
  }
}
