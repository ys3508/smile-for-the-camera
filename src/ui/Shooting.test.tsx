import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { mute } from '../audio/mute.ts'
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

async function readyShutter() {
  return waitFor(() => {
    const shutter = screen.getByRole('button', { name: 'START SHOOTING' }) as HTMLButtonElement
    expect(shutter.disabled).toBe(false)
    return shutter
  })
}

describe('shooting', () => {
  afterEach(() => {
    mute.set(false)
  })

  it('shows the final-size booth layout while the camera starts', async () => {
    const t = makeTestBooth({ getUserMedia: () => new Promise<MediaStream>(() => {}) })
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    expect(await screen.findByText('starting camera… (｡•ᴗ•｡)')).toBeTruthy()
    expect(document.querySelector('.preview-wrap')).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Photos taken' }).children).toHaveLength(4)
    expect((screen.getByRole('button', { name: 'START SHOOTING' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('counts 3-2-1 with a live region, then takes the shot into the tray', async () => {
    const g = gatedSleep()
    const t = makeTestBooth({ sleep: g.sleep })
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await readyShutter()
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
    await readyShutter()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
    await waitFor(() => expect(t.grab).toHaveBeenCalledTimes(4))
    expect(t.synth.shutter).toHaveBeenCalledTimes(4)
    await waitFor(() => expect(t.stopped()).toBe(true))
    expect(t.grab).toHaveBeenCalledTimes(4)
  })

  it('the flash is a soft fade: peak below 1, >= 200 ms in and out', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await readyShutter()
    const flash = screen.getByTestId('flash')
    expect(flash.style.getPropertyValue('--fade-peak')).toBe(String(FADE_PEAK))
    expect(flash.style.getPropertyValue('--fade-in')).toBe(`${FADE_IN_MS}ms`)
    expect(flash.style.getPropertyValue('--fade-out')).toBe(`${FADE_OUT_MS}ms`)
    expect(flash.getAttribute('aria-hidden')).toBe('true')
  })

  it('the sound toggle mutes audio and shows a pressed state', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    const button = await waitFor(() => screen.getByRole('button', { name: '♪ on' }))
    expect(button.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button)
    expect(screen.getByRole('button', { name: '♪ off' }).getAttribute('aria-pressed')).toBe('true')
    expect(mute.get()).toBe(true)
  })

  it.each([' ', 'Enter'])('%s starts shooting from the keyboard', async (key) => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    const shutter = await readyShutter()
    expect(shutter.textContent).toBe('STARTspace')
    fireEvent.keyDown(window, { key })
    await waitFor(() => expect(t.grab).toHaveBeenCalledTimes(4))
  })

  it('shows all four tray photos before opening the result screen', async () => {
    const g = gatedSleep()
    const t = makeTestBooth({ sleep: g.sleep })
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await readyShutter()
    fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' }))
    for (let i = 0; i < 15; i++) {
      await waitFor(() => expect(g.pending()).toBeGreaterThan(0))
      await g.release()
    }
    await waitFor(() => expect(t.grab).toHaveBeenCalledTimes(4))
    expect(screen.getByTestId('slot-3').className).toContain('filled')
    expect(screen.queryByRole('link', { name: 'Save Photo Strip' })).toBeNull()
    await waitFor(() => expect(g.pending()).toBeGreaterThan(0))
    await g.release()
    await waitFor(() => screen.getByRole('heading', { name: "You're picture perfect!" }))
  })

  it('controls are locked while shooting', async () => {
    const g = gatedSleep()
    const t = makeTestBooth({ sleep: g.sleep })
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await readyShutter()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
    expect((screen.getByRole('button', { name: 'START SHOOTING' }) as HTMLButtonElement).disabled).toBe(true)
    for (const r of screen.getAllByRole('radio')) expect((r as HTMLButtonElement).disabled).toBe(true)
  })
})
