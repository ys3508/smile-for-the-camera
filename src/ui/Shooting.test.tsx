import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FADE_IN_MS, FADE_OUT_MS, FADE_PEAK } from '../booth/timing.ts'
import { SweetSide } from './SweetSide.tsx'
import { makeTestBooth } from './testkit.ts'

function gatedSleep() {
  const waiting: Array<() => void> = []
  const sleep = (_ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      if (signal.aborted) return reject(new DOMException('x', 'AbortError'))
      signal.addEventListener('abort', () => reject(new DOMException('x', 'AbortError')), { once: true })
      waiting.push(resolve)
    })
  const release = async () => {
    await act(async () => {
      waiting.shift()?.()
      await Promise.resolve()
    })
  }
  return { sleep, release, pending: () => waiting.length }
}

describe('shooting', () => {
  it('counts 3-2-1 with a live region, then takes the shot into the tray', async () => {
    const g = gatedSleep()
    const t = makeTestBooth({ sleep: g.sleep })
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
    expect(screen.getByText('SHOT 01 / 04')).toBeTruthy()
    const live = () => document.querySelector('[aria-live="polite"]')!.textContent
    expect(live()).toBe('3')
    expect(t.synth.unlock).toHaveBeenCalled()
    await g.release()
    expect(live()).toBe('2')
    await g.release()
    expect(live()).toBe('1')
    expect(t.grab).not.toHaveBeenCalled()
    await g.release()
    await waitFor(() => expect(t.grab).toHaveBeenCalledTimes(1))
    expect(t.synth.shutter).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('slot-0').className).toContain('filled')
    expect(screen.getByTestId('slot-1').className).not.toContain('filled')
  })

  it('takes exactly four shots and then stops the camera', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
    await waitFor(() => expect(t.grab).toHaveBeenCalledTimes(4))
    expect(t.synth.shutter).toHaveBeenCalledTimes(4)
    await waitFor(() => expect(t.stopped()).toBe(true))
    expect(t.grab).toHaveBeenCalledTimes(4)
  })

  it('the flash is a soft fade: peak below 1, >= 200 ms in and out', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    const flash = screen.getByTestId('flash')
    expect(flash.style.getPropertyValue('--fade-peak')).toBe(String(FADE_PEAK))
    expect(flash.style.getPropertyValue('--fade-in')).toBe(`${FADE_IN_MS}ms`)
    expect(flash.style.getPropertyValue('--fade-out')).toBe(`${FADE_OUT_MS}ms`)
    expect(flash.getAttribute('aria-hidden')).toBe('true')
  })

  it('the sound toggle mutes the synth and shows a pressed state', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: /Sound/ }))
    expect(screen.getByRole('button', { name: /Sound/ }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: /Sound/ }))
    expect(t.synth.setMuted).toHaveBeenCalledWith(true)
    expect(screen.getByRole('button', { name: /Sound/ }).getAttribute('aria-pressed')).toBe('false')
  })

  it('controls are locked while shooting', async () => {
    const g = gatedSleep()
    const t = makeTestBooth({ sleep: g.sleep })
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
    expect((screen.getByRole('button', { name: 'START SHOOTING' }) as HTMLButtonElement).disabled).toBe(true)
    for (const r of screen.getAllByRole('radio')) expect((r as HTMLButtonElement).disabled).toBe(true)
  })
})
