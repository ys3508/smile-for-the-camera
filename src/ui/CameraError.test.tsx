import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SweetSide } from './SweetSide.tsx'
import { makeTestBooth } from './testkit.ts'

const rejectWith = (name: string) => vi.fn(() => Promise.reject({ name }))

describe('camera error screens', () => {
  it.each([
    ['NotAllowedError', /turned off for this page/],
    ['NotFoundError', /cannot find a camera/],
    ['NotReadableError', /did not start/],
  ])('%s shows a friendly screen with Back', async (name, title) => {
    const t = makeTestBooth({ getUserMedia: rejectWith(name) })
    const onExit = vi.fn()
    render(<SweetSide onExit={onExit} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('heading', { name: title }))
    fireEvent.click(screen.getByRole('button', { name: 'Home' }))
    expect(onExit).toHaveBeenCalled()
  })

  it('Try again requests the camera again and recovers', async () => {
    let fail = true
    const probe = makeTestBooth()
    const gum = vi.fn(() => (fail ? Promise.reject({ name: 'NotAllowedError' }) : Promise.resolve(probe.stream)))
    const t2 = makeTestBooth({ getUserMedia: gum })
    render(<SweetSide onExit={() => {}} makeBooth={t2.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'Try again' }))
    fail = false
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Try again' })))
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    expect(gum).toHaveBeenCalledTimes(2)
  })

  it('uses no alert() or confirm()', async () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const confirmSpy = vi.spyOn(window, 'confirm').mockImplementation(() => true)
    const t = makeTestBooth({ getUserMedia: rejectWith('NotAllowedError') })
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'Try again' }))
    expect(alertSpy).not.toHaveBeenCalled()
    expect(confirmSpy).not.toHaveBeenCalled()
  })

  it('an unplugged camera mid-session shows the error screen and the tracks are stopped', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    act(() => t.trackListeners[0]())
    await waitFor(() => screen.getByRole('button', { name: 'Try again' }))
    expect(t.stopped()).toBe(true)
  })

  it('a session after an unplugged camera still runs after Try again', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    act(() => t.trackListeners[0]())
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Try again' })))
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'START SHOOTING' })))
    await waitFor(() => expect(t.grab).toHaveBeenCalledTimes(4))
  })
})
