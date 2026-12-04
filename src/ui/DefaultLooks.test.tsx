import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { lookCategories, lookLabel } from '../booth/index.ts'
import type { Booth } from '../booth/index.ts'
import { makeTestBooth } from './testkit.ts'
import { SweetSide } from './SweetSide.tsx'
import { WorldPhotoBooth } from './WorldPhotoBooth.tsx'
import { WORLD_CONFIG, type ThemeId } from './worldConfig.ts'

vi.mock('../together-apart/remote.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../together-apart/remote.ts')>()),
  fetchRemoteInvitation: vi.fn(async () => ({
    version: 1,
    kind: 'together-apart-invitation',
    invitationId: '11111111-1111-4111-8111-111111111111',
    guestToken: 'a'.repeat(43),
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    frame: 'christmas',
    theme: 'christmas',
    photos: ['data:image/jpeg;base64,AA==', 'data:image/jpeg;base64,AA==', 'data:image/jpeg;base64,AA==', 'data:image/jpeg;base64,AA=='],
  })),
}))

afterEach(() => vi.unstubAllGlobals())

/** Category label and look label as the picker shows them, per world. */
const EXPECTED: Record<Exclude<ThemeId, 'sweet'>, { category: string; look: string }> = {
  other: { category: 'Strange Picks', look: 'Daguerreotype' },
  christmas: { category: 'Pretty Picks', look: 'Warm CCD' },
  halloween: { category: 'Film', look: 'Soft Neg 160' },
}

function trackedBooth() {
  const test = makeTestBooth()
  const ref: { booth: Booth | null } = { booth: null }
  return { test, ref, make: () => (ref.booth = test.make()) }
}

describe('default looks per world', () => {
  for (const [theme, expected] of Object.entries(EXPECTED) as [Exclude<ThemeId, 'sweet'>, (typeof EXPECTED)['other']][]) {
    it(`${theme}: "${expected.category}" / "${expected.look}" exist in the picker`, () => {
      const config = WORLD_CONFIG[theme]
      expect(lookLabel(config.defaultResultLook)).toBe(expected.look)
      const first = lookCategories(config.filterSide).find((category) => category.looks.includes(config.defaultResultLook))
      expect(first?.label).toBe(expected.category)
    })
  }

  it('leaves Sweet unchanged and gives The Other Side a plain black frame on white paper', () => {
    expect(WORLD_CONFIG.sweet.defaultResultLook).toBe('filter:retro-digital-cold-ccd')
    expect(WORLD_CONFIG.sweet.defaultFrame).toBe('doodle')
    expect(WORLD_CONFIG.other.defaultFrame).toBe('plain')
    expect(WORLD_CONFIG.other.photoOutlineToken).toBe('--memory-black')
    expect(WORLD_CONFIG.other.backgroundToken).toBe('--memory-white')
  })

  for (const theme of ['christmas', 'halloween', 'other'] as const) {
    it(`${theme}: the default look is live from the first frame, before any capture`, async () => {
      const { ref, make } = trackedBooth()
      render(<WorldPhotoBooth theme={theme} onExit={() => {}} makeBooth={make} horrorSeed={1} />)
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open camera' })))
      await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
      expect(ref.booth!.state.shots).toHaveLength(0)
      expect(ref.booth!.state.filter).toBe(WORLD_CONFIG[theme].defaultResultLook)
    })
  }

  it('sweet: the live preview stays untouched before capture', async () => {
    const { ref, make } = trackedBooth()
    render(<WorldPhotoBooth theme="sweet" onExit={() => {}} makeBooth={make} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open camera' })))
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    expect(ref.booth!.state.filter).toBe('none')
  })

  it('halloween: customize opens with the Film chip and Soft Neg 160 selected', async () => {
    const { test } = trackedBooth()
    // jsdom has no 2D canvas: the composition itself is covered elsewhere.
    const make = () => Object.assign(test.make(), { buildComposition: async () => new Blob(['png']) })
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })))
    const { container } = render(<WorldPhotoBooth theme="halloween" onExit={() => {}} makeBooth={make} />)
    fireEvent.click(screen.getByRole('button', { name: /Upload Photos/ }))
    const files = [1, 2, 3, 4].map((n) => new File(['x'], `${n}.jpg`, { type: 'image/jpeg' }))
    fireEvent.change(container.querySelector<HTMLInputElement>('input[type="file"]')!, { target: { files } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Review my photos|Open camera|Continue/ })))
    await waitFor(() => screen.getByRole('button', { name: 'Customize', exact: true } as never))
    fireEvent.click(screen.getByRole('button', { name: 'Customize', exact: true } as never))
    expect(screen.getByRole('tab', { name: 'filters' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Film' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Soft Neg 160' }).getAttribute('aria-checked')).toBe('true')
  })

  it('a guest opening a Christmas invitation sees Warm CCD from the first frame', async () => {
    const { ref, make } = trackedBooth()
    render(<SweetSide guidedSetup inviteToken={'a'.repeat(43)} onExit={() => {}} makeBooth={make} />)
    await waitFor(() => expect(ref.booth?.state.phase).toBe('ready'))
    await waitFor(() => expect(ref.booth!.state.filter).toBe('filter:retro-digital-warm-ccd'))
    expect(ref.booth!.state.shots).toHaveLength(0)
  })
})
