import { describe, expect, it } from 'vitest'
import { WORLD_CONFIG } from './worldConfig.ts'

describe('world theme presets', () => {
  it('keeps the approved photographic defaults', () => {
    expect(WORLD_CONFIG.sweet.defaultResultLook).toBe('filter:retro-digital-cold-ccd')
    expect(WORLD_CONFIG.other.defaultResultLook).toBe('filter:vintage-daguerreotype')
    expect(WORLD_CONFIG.christmas.defaultResultLook).toBe('filter:retro-digital-warm-ccd')
    expect(WORLD_CONFIG.halloween.defaultResultLook).toBe('filter:film-portra-160')
  })

  it('registers dedicated seasonal frames and enables horror only for The Other Side', () => {
    expect(WORLD_CONFIG.christmas.defaultFrame).toBe('christmas')
    expect(WORLD_CONFIG.halloween.defaultFrame).toBe('halloween')
    expect(Object.entries(WORLD_CONFIG).filter(([, config]) => config.horror).map(([id]) => id)).toEqual(['other'])
  })

  it('uses the supplied seasonal wallpaper assets', () => {
    expect(WORLD_CONFIG.christmas.background).toBe('/arts/christmas-desktop-3344x1882.webp')
    expect(WORLD_CONFIG.halloween.background).toBe('/arts/halloween-wallpaper-3344x1882.webp')
  })
})
