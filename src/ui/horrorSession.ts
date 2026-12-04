export const HORROR_ENTITIES = [
  'pink-catbat', 'pink-bunny-skull', 'pink-single-eye', 'pink-candy-maw', 'pink-doll-spider', 'pink-ribbon-visitor',
  'black-moth-cat', 'black-bunny-skull', 'black-giant-maw', 'black-doll-spider', 'black-ribbon-visitor', 'black-jackbox',
] as const
export type HorrorEntity = (typeof HORROR_ENTITIES)[number]
export type HorrorSide = 'left' | 'right' | 'top' | 'bottom'
export type HorrorIntensity = 'gentle' | 'full'
export type HorrorTone = 'pink' | 'black'

export interface HorrorAsset { src: string; tone: HorrorTone; sides: readonly HorrorSide[] }

export const HORROR_ASSETS: Readonly<Record<HorrorEntity, HorrorAsset>> = {
  'pink-catbat': { src: '/horror-assets-v2/corrupted-catbat.png', tone: 'pink', sides: ['right', 'left'] },
  'pink-bunny-skull': { src: '/horror-assets-v2/corrupted-bunny-skull.png', tone: 'pink', sides: ['left', 'right'] },
  'pink-single-eye': { src: '/horror-assets-v2/corrupted-single-eye-mascot.png', tone: 'pink', sides: ['right', 'left'] },
  'pink-candy-maw': { src: '/horror-assets-v2/encounter-candy-maw.png', tone: 'pink', sides: ['bottom'] },
  'pink-doll-spider': { src: '/horror-assets-v2/encounter-doll-spider.png', tone: 'pink', sides: ['top', 'right'] },
  'pink-ribbon-visitor': { src: '/horror-assets-v2/encounter-ribbon-visitor.png', tone: 'pink', sides: ['left', 'right'] },
  'black-moth-cat': { src: '/horror-assets-v3-black/black-moth-cat.png', tone: 'black', sides: ['right', 'left'] },
  'black-bunny-skull': { src: '/horror-assets-v3-black/black-bunny-skull.png', tone: 'black', sides: ['left', 'right'] },
  'black-giant-maw': { src: '/horror-assets-v3-black/black-giant-maw.png', tone: 'black', sides: ['bottom', 'top'] },
  'black-doll-spider': { src: '/horror-assets-v3-black/black-doll-spider.png', tone: 'black', sides: ['top', 'right'] },
  'black-ribbon-visitor': { src: '/horror-assets-v3-black/black-ribbon-visitor.png', tone: 'black', sides: ['left', 'right'] },
  'black-jackbox': { src: '/horror-assets-v3-black/black-jackbox.png', tone: 'black', sides: ['bottom', 'left'] },
}

export const HORROR_SUPPORT: Readonly<Record<HorrorTone, { watcher: string; interface: string }>> = {
  pink: { watcher: '/horror-assets-v2/watching-bow-garland.png', interface: '/horror-assets-v2/interface-haunted-popups.png' },
  black: { watcher: '/horror-assets-v3-black/black-eye-garland.png', interface: '/horror-assets-v3-black/black-interface-invader.png' },
}

export const HORROR_TIMING = {
  gentle: { entranceMs: 160, holdMs: 560, exitMs: 180, firstEncounterMs: 900, fakeCompleteMs: 1100, reactionCaptureMs: 700, soundVolume: 0.16 },
  full: { entranceMs: 90, holdMs: 480, exitMs: 120, firstEncounterMs: 690, fakeCompleteMs: 900, reactionCaptureMs: 700, soundVolume: 0.32 },
} as const

export interface HorrorSessionPlan {
  entity: HorrorEntity
  side: HorrorSide
  scareShot: 0 | 1 | 2
  scareCountdown: 1 | 2 | 3
  intensity: HorrorIntensity
  tone: HorrorTone
}

/** Mulberry32 keeps an injected seed reproducible without maintaining a global RNG. */
function randomValues(seed: number): () => number {
  let value = seed >>> 0
  return () => {
    value += 0x6d2b79f5
    let next = value
    next = Math.imul(next ^ (next >>> 15), next | 1)
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61)
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296
  }
}

export function createHorrorSession(
  seed: number,
  intensity: HorrorIntensity = 'gentle',
  entities: readonly HorrorEntity[] = HORROR_ENTITIES,
): HorrorSessionPlan | null {
  if (!entities.length) return null
  const random = randomValues(seed)
  const entity = entities[Math.floor(random() * entities.length)]!
  const asset = HORROR_ASSETS[entity]
  return {
    entity,
    side: asset.sides[Math.floor(random() * asset.sides.length)]!,
    scareShot: Math.floor(random() * 3) as 0 | 1 | 2,
    scareCountdown: (3 - Math.floor(random() * 3)) as 1 | 2 | 3,
    intensity,
    tone: asset.tone,
  }
}

export function createHorrorSeed(): number {
  const values = new Uint32Array(1)
  globalThis.crypto?.getRandomValues?.(values)
  return values[0] || (Date.now() >>> 0)
}
