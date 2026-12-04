import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'
import { SweetSide } from './SweetSide.tsx'
import { makeTestBooth } from './testkit.ts'

function gatedSleep() {
  return (_ms: number, signal: AbortSignal) =>
    new Promise<void>((_, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('x', 'AbortError')), { once: true })
    })
}

afterEach(() => vi.unstubAllGlobals())

describe('camera lifecycle', () => {
  it('pagehide stops every track', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    expect(t.stopped()).toBe(false)
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(t.stopped()).toBe(true)
  })

  it('leaving mid-sequence aborts it, stops every track, and takes no further shots', async () => {
    const t = makeTestBooth({ sleep: gatedSleep() })
    const { unmount } = render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
    unmount()
    expect(t.stopped()).toBe(true)
    await Promise.resolve()
    expect(t.grab).not.toHaveBeenCalled()
  })

  it('unmounting while the camera is still starting still stops the tracks', async () => {
    let resolve!: (s: MediaStream) => void
    const probe = makeTestBooth()
    const t = makeTestBooth({ getUserMedia: () => new Promise<MediaStream>((r) => (resolve = r)) })
    const { unmount } = render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    unmount()
    await act(async () => {
      resolve(t.stream)
      await Promise.resolve()
    })
    expect(t.stopped()).toBe(true)
    expect(probe.stopped()).toBe(false)
  })

  it('Retake ends the previous session (idempotent with the auto-stop at four shots)', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
    await waitFor(() => expect(t.grab).toHaveBeenCalledTimes(4))
    expect(t.stopped()).toBe(true)
  })
})

describe('App', () => {
  it('The Other Side selection does not request the camera, then Just Me shows consent', () => {
    const gum = vi.fn()
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: gum } })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /The Other Side/ }))
    expect(gum).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Smile for the Camera' })).toBeTruthy()
    expect(document.querySelector('.consent-window')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Just Me/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Open camera' }))
    expect(screen.queryByRole('heading', { name: 'Smile for the Camera' })).toBeNull()
    expect(document.querySelector('.consent-window')).not.toBeNull()
  })

  it('The Sweet Side opens the booth, and Back returns to the landing screen', async () => {
    const gum = vi.fn(() => Promise.reject({ name: 'NotFoundError' }))
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: gum } })
    render(<App />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Just Me/ })))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open camera' })))
    await waitFor(() => screen.getByRole('heading', { name: /cannot find a camera/ }))
    expect(gum).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { name: /The Other Side/ })).toBeTruthy()
  })
})
