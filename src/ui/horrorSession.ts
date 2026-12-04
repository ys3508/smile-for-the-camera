export const HORROR_ENTITIES = ['ghost', 'cat', 'pumpkin'] as const
export type HorrorEntity = (typeof HORROR_ENTITIES)[number]
export type HorrorSide = 'left' | 'right' | 'bottom'

export const HORROR_TIMING = {
  firstEncounterMs: 820,
  fakeCompleteMs: 1000,
  reactionCaptureMs: 700,
  soundVolume: 0.24,
} as const

export interface HorrorSessionPlan {
  entity: HorrorEntity
  side: HorrorSide
  scareShot: 0 | 1 | 2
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

export function createHorrorSession(seed: number, entities: readonly HorrorEntity[] = HORROR_ENTITIES): HorrorSessionPlan | null {
  if (!entities.length) return null
  const random = randomValues(seed)
  const sides = ['left', 'right', 'bottom'] as const
  return {
    entity: entities[Math.floor(random() * entities.length)]!,
    side: sides[Math.floor(random() * sides.length)]!,
    scareShot: Math.floor(random() * 3) as 0 | 1 | 2,
  }
}

export function createHorrorSeed(): number {
  const values = new Uint32Array(1)
  globalThis.crypto?.getRandomValues?.(values)
  return values[0] || (Date.now() >>> 0)
}
