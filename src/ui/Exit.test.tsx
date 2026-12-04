import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Synth } from '../audio/synth.ts'
import { createDirectorStore } from './useDirector.ts'
import { OtherBooth } from './OtherBooth.tsx'
import { OtherSide } from './OtherSide.tsx'
import { initialView } from './otherView.ts'
import { ReceiptScreen } from './ReceiptScreen.tsx'
import { makeTestBooth } from './testkit.ts'

afterEach(() => {
  document.documentElement.style.removeProperty('--decay')
})

describe('exit from OtherSide', () => {
  it.each(['button', 'escape'] as const)('exits from CONSENT with the %s', async (how) => {
    const onNavigate = vi.fn()
    render(<OtherSide onNavigate={onNavigate} />)
    await waitFor(() => screen.getByRole('button', { name: 'Start' }))
    if (how === 'button') fireEvent.click(screen.getByRole('button', { name: 'Exit' }))
    else fireEvent.keyDown(window, { key: 'Escape' })
    expect(onNavigate).toHaveBeenCalledWith('sweet')
  })

  it.each(['button', 'escape'] as const)(
    'in SWEET, %s stops the camera, resets decay, stops audio and shows the Sweet Side',
    async (how) => {
      const t = makeTestBooth()
      const onNavigate = vi.fn()
      document.documentElement.style.setProperty('--decay', '0.4')
      render(<OtherSide onNavigate={onNavigate} makeBooth={() => t.make()} />)
      await waitFor(() => screen.getByRole('button', { name: 'Start' }))
      fireEvent.click(screen.getByRole('button', { name: 'Start' }))
      await waitFor(() => expect(t.getUserMedia).toHaveBeenCalled())
      await waitFor(() => screen.getByRole('button', { name: 'Exit' }))
      expect(onNavigate).not.toHaveBeenCalled()
      let offBefore: boolean | null = null
      act(() => {
        if (how === 'button') fireEvent.click(screen.getByRole('button', { name: 'Exit' }))
        else fireEvent.keyDown(window, { key: 'Escape' })
      })
      offBefore = t.stopped()
      expect(offBefore).toBe(true)
      expect(t.tracks.every((tr) => tr.stop.mock.calls.length > 0)).toBe(true)
      expect(document.documentElement.style.getPropertyValue('--decay')).toBe('0')
      expect(onNavigate).toHaveBeenCalledWith('sweet')
    },
  )

  it('removes the Escape listener on unmount', async () => {
    const onNavigate = vi.fn()
    const { unmount } = render(<OtherSide onNavigate={onNavigate} />)
    await waitFor(() => screen.getByRole('button', { name: 'Start' }))
    onNavigate.mockClear()
    unmount()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onNavigate).not.toHaveBeenCalled()
  })
})

describe('director store exit', () => {
  it('stops audio and the camera and resets decay', async () => {
    const t = makeTestBooth()
    const synth = { unlock: vi.fn(), play: vi.fn(), stopAll: vi.fn(), shutter: vi.fn(), setCap: vi.fn() } as unknown as Synth
    const store = createDirectorStore(() => t.make(), () => undefined, synth)
    document.documentElement.style.setProperty('--decay', '0.4')
    store.dispatch({ type: 'enter' })
    store.dispatch({ type: 'start' })
    await waitFor(() => expect(t.getUserMedia).toHaveBeenCalled())
    await Promise.resolve()
    store.dispatch({ type: 'exit' })
    expect(synth.stopAll).toHaveBeenCalled()
    expect(t.stopped()).toBe(true)
    expect(document.documentElement.style.getPropertyValue('--decay')).toBe('0')
    store.dispose()
  })
})

describe('exit buttons in the booth and receipt screens', () => {
  it('OtherBooth Exit and camera error Back dispatch exit', async () => {
    const t = makeTestBooth({ getUserMedia: vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'NotAllowedError' })) })
    const booth = t.make()
    const dispatch = vi.fn()
    booth.start().catch(() => {})
    render(<OtherBooth booth={booth} view={initialView} dispatch={dispatch} beforeShutter={async () => {}} />)
    const back = await waitFor(() => screen.getByRole('button', { name: /back/i }))
    fireEvent.click(back)
    expect(dispatch).toHaveBeenCalledWith({ type: 'exit' })
    booth.end()
  })

  it('OtherBooth shows an Exit button while the camera runs', async () => {
    const t = makeTestBooth()
    const booth = t.make()
    const dispatch = vi.fn()
    booth.start().catch(() => {})
    render(<OtherBooth booth={booth} view={initialView} dispatch={dispatch} beforeShutter={async () => {}} />)
    fireEvent.click(await waitFor(() => screen.getByRole('button', { name: 'Exit' })))
    expect(dispatch).toHaveBeenCalledWith({ type: 'exit' })
    booth.end()
  })

  it('ReceiptScreen has Exit before the receipt buttons appear', () => {
    const dispatch = vi.fn()
    render(<ReceiptScreen booth={null} view={initialView} dispatch={dispatch} />)
    fireEvent.click(screen.getByRole('button', { name: 'Exit' }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'exit' })
  })

  it('shows "camera off" only after every track is stopped', async () => {
    const t = makeTestBooth()
    const booth = t.make()
    await booth.start()
    await booth.capture()
    const el = <OtherBooth booth={booth} view={initialView} dispatch={() => {}} beforeShutter={async () => {}} />
    const { container, rerender } = render(el)
    expect(container.textContent).not.toContain('camera off')
    expect(t.tracks.some((tr) => tr.stop.mock.calls.length > 0)).toBe(false)
    act(() => booth.stopCamera())
    expect(t.stopped()).toBe(true)
    expect(booth.cameraLive).toBe(false)
    rerender(<OtherBooth booth={booth} view={{ ...initialView }} dispatch={() => {}} beforeShutter={async () => {}} />)
    expect(container.textContent).toContain('camera off')
    booth.end()
  })
})
