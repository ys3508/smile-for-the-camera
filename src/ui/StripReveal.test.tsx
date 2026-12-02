import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SweetSide } from './SweetSide.tsx'
import { STRIP_FILENAME } from './StripReveal.tsx'
import { makeTestBooth } from './testkit.ts'

beforeEach(() => {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (tg, k: string) => (k === 'measureText' ? () => ({ width: 10 }) : k in tg ? tg[k] : () => {}),
    set: (tg, k: string, v) => ((tg[k] = v), true),
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(new Blob(['x'], { type: 'image/png' })))
  URL.createObjectURL = vi.fn(() => 'blob:strip')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => vi.restoreAllMocks())

async function finishSession() {
  const t = makeTestBooth()
  const onExit = vi.fn()
  render(<SweetSide onExit={onExit} makeBooth={t.make} />)
  await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
  await waitFor(() => screen.getByRole('link', { name: 'Save PNG' }))
  return { t, onExit }
}

describe('strip reveal', () => {
  it('shows the strip and a PNG download link after the fourth shot', async () => {
    const { t } = await finishSession()
    const link = screen.getByRole('link', { name: 'Save PNG' })
    expect(link.getAttribute('href')).toBe('blob:strip')
    expect(link.getAttribute('download')).toBe(STRIP_FILENAME)
    expect(screen.getByAltText('Your four-photo strip')).toBeTruthy()
    expect(t.grab).toHaveBeenCalledTimes(4)
    expect(t.stopped()).toBe(true)
  })

  it('Retake starts a fresh session with a new camera request, and revokes the old URL', async () => {
    const { t } = await finishSession()
    fireEvent.click(screen.getByRole('button', { name: 'Retake' }))
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    expect(t.getUserMedia).toHaveBeenCalledTimes(2)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:strip')
    expect(screen.queryByRole('link', { name: 'Save PNG' })).toBeNull()
    expect(screen.getByTestId('slot-0').className).not.toContain('filled')
  })

  it('every session is exactly four frames, also after a retake', async () => {
    const { t } = await finishSession()
    fireEvent.click(screen.getByRole('button', { name: 'Retake' }))
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
    await waitFor(() => screen.getByRole('link', { name: 'Save PNG' }))
    expect(t.grab).toHaveBeenCalledTimes(8)
  })
})
