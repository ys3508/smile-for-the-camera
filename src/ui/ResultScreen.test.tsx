import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PRINT_STEPS } from '../booth/index.ts'
import type { Booth } from '../booth/index.ts'
import { SweetSide } from './SweetSide.tsx'
import { STRIP_FILENAME } from './ResultScreen.tsx'
import { makeTestBooth } from './testkit.ts'

let toBlob: ReturnType<typeof vi.fn>

beforeEach(() => {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (tg, k: string) =>
      k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k in tg ? tg[k] : () => {},
    set: (tg, k: string, v) => ((tg[k] = v), true),
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  toBlob = vi.fn((cb: BlobCallback) => cb(new Blob(['x'], { type: 'image/png' })))
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(toBlob as never)
  let n = 0
  URL.createObjectURL = vi.fn(() => `blob:strip-${n++}`)
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function readyShutter() {
  return waitFor(() => {
    const shutter = screen.getByRole('button', { name: 'START SHOOTING' }) as HTMLButtonElement
    expect(shutter.disabled).toBe(false)
    return shutter
  })
}

async function finishSession() {
  const t = makeTestBooth()
  let booth: Booth | undefined
  const onExit = vi.fn()
  render(
    <SweetSide
      onExit={onExit}
      makeBooth={() => {
        booth = t.make()
        return booth
      }}
    />,
  )
  await readyShutter()
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
  await waitFor(() => screen.getByRole('link', { name: 'Save Photo Strip' }))
  return { t, onExit, booth: () => booth! }
}

describe('result screen', () => {
  it('shows print-studio.exe with the headline, actions and four retake thumbnails', async () => {
    const { t } = await finishSession()
    expect(screen.getByText('print-studio.exe')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe("You're picture perfect!")
    expect(screen.getByText('Your little memory is ready.')).toBeTruthy()
    const buttons = document.querySelectorAll('.result-buttons > *')
    expect([...buttons].map((b) => b.textContent)).toEqual(['Change Frame', 'Back to Home'])
    expect(screen.getByRole('link', { name: 'Save Photo Strip' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Take Another' }).textContent).toBe('Again')
    expect(screen.queryByRole('list', { name: 'Photos taken' })).toBeNull()
    expect(screen.getByRole('list', { name: 'Choose a photo to retake' }).children).toHaveLength(4)
    expect(screen.getAllByRole('button', { name: /Choose photo \d to retake/ })).toHaveLength(4)
    expect(screen.getByAltText('Your four-photo strip')).toBeTruthy()
    expect(screen.queryByLabelText('Notepad')).toBeNull()
    expect(screen.queryByText('♡ made by you')).toBeNull()
    expect(t.grab).toHaveBeenCalledTimes(4)
    expect(t.stopped()).toBe(true)
  })

  it('S activates the strip download', async () => {
    await finishSession()
    const link = screen.getByRole('link', { name: 'Save Photo Strip' })
    const saved = vi.fn((e: Event) => e.preventDefault())
    link.addEventListener('click', saved)
    fireEvent.keyDown(window, { key: 's' })
    expect(saved).toHaveBeenCalledTimes(1)
  })

  it('clicking the strip while it prints finishes it immediately', async () => {
    const { booth } = await finishSession()
    const image = screen.getByAltText('Your four-photo strip')
    act(() => booth().printer.reset())
    const printing = booth().printer.feed()
    fireEvent.click(image)
    expect(booth().printer.progress).toBe(1)
    await printing
  })

  it('clicking a photo in the strip offers to retake that photo', async () => {
    const { booth } = await finishSession()
    act(() => booth().printer.finish())
    const image = screen.getByAltText('Your four-photo strip')
    vi.spyOn(image, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 1800 } as DOMRect)
    fireEvent.click(image, { clientY: 666 })
    expect(screen.getByRole('button', { name: 'retake this one' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Choose photo 2 to retake' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('offers to retake a thumbnail and replaces only that photo', async () => {
    const { t, booth } = await finishSession()
    const before = [...booth().state.shots]
    fireEvent.click(screen.getByRole('button', { name: 'Choose photo 2 to retake' }))
    expect(screen.getByRole('button', { name: 'retake this one' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'retake this one' }))
    await waitFor(() => expect(t.grab).toHaveBeenCalledTimes(5))
    await waitFor(() => screen.getByRole('link', { name: 'Save Photo Strip' }))
    expect(booth().state.shots[0]).toBe(before[0])
    expect(booth().state.shots[1].captured).not.toBe(before[1].captured)
    expect(booth().state.shots[2]).toBe(before[2])
    expect(booth().state.shots[3]).toBe(before[3])
    expect(t.getUserMedia).toHaveBeenCalledTimes(2)
  })

  it('Save Photo Strip is a PNG download link', async () => {
    await finishSession()
    const link = screen.getByRole('link', { name: 'Save Photo Strip' })
    expect(link.getAttribute('href')).toMatch(/^blob:strip-/)
    expect(link.getAttribute('download')).toBe(STRIP_FILENAME)
  })

  it('feeds the strip out step by step with a printer click every sixth step', async () => {
    const { t, booth } = await finishSession()
    await waitFor(() => expect(booth().printer.progress).toBe(1))
    expect(t.synth.printerStep).toHaveBeenCalledTimes(Math.floor(PRINT_STEPS / 6))
    for (let i = 1; i <= Math.floor(PRINT_STEPS / 6); i++) {
      expect(t.synth.printerStep).toHaveBeenNthCalledWith(i, 0.5)
    }
    expect((screen.getByAltText('Your four-photo strip') as HTMLElement).style.transform).toBe('translateY(0%)')
  })

  it('another module can trigger extra feeds through booth.printer', async () => {
    const { t, booth } = await finishSession()
    await waitFor(() => expect(booth().printer.progress).toBe(1))
    const seen = vi.fn()
    booth().printer.onFeed(seen)
    await act(async () => {
      await booth().printer.feed(3)
    })
    expect(seen).toHaveBeenCalledTimes(3)
    expect(t.synth.printerStep).toHaveBeenCalledTimes(Math.floor((PRINT_STEPS + 3) / 6))
    for (let i = 1; i <= Math.floor((PRINT_STEPS + 3) / 6); i++) {
      expect(t.synth.printerStep).toHaveBeenNthCalledWith(i, 0.5)
    }
  })

  it('Change Frame recomposes from the same four shots without retaking', async () => {
    const { t, booth } = await finishSession()
    await waitFor(() => expect(booth().printer.progress).toBe(1))
    expect(toBlob).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('radiogroup', { name: 'Frame' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Change Frame' }))
    const frames = () => within(screen.getByRole('radiogroup', { name: 'Frame' })).getAllByRole('radio')
    await act(async () => fireEvent.click(frames()[1]))
    await waitFor(() => expect(toBlob).toHaveBeenCalledTimes(2))
    expect(booth().state.frame).toBe('ribbon')
    const filters = within(screen.getByRole('radiogroup', { name: 'Filter' }))
    await act(async () => fireEvent.click(filters.getByRole('radio', { name: 'Sakura' })))
    await waitFor(() => expect(toBlob).toHaveBeenCalledTimes(3))
    expect(booth().state.filter).toBe('filter:japanese-sakura')
    expect(booth().state.shots).toHaveLength(4)
    expect(t.getUserMedia).toHaveBeenCalledTimes(1)
    expect(t.grab).toHaveBeenCalledTimes(4)
    // re-composing does not print again
    expect(t.synth.printerStep).toHaveBeenCalledTimes(Math.floor(PRINT_STEPS / 6))
    for (let i = 1; i <= Math.floor(PRINT_STEPS / 6); i++) {
      expect(t.synth.printerStep).toHaveBeenNthCalledWith(i, 0.5)
    }
    expect(URL.revokeObjectURL).toHaveBeenCalled()
  })

  it('Take Another starts a fresh session with a new camera request', async () => {
    const { t } = await finishSession()
    fireEvent.click(screen.getByRole('button', { name: 'Take Another' }))
    await readyShutter()
    expect(t.getUserMedia).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('link', { name: 'Save Photo Strip' })).toBeNull()
    expect(screen.getByTestId('slot-0').className).not.toContain('filled')
  })

  it('every session is exactly four frames, also after Take Another', async () => {
    const { t } = await finishSession()
    fireEvent.click(screen.getByRole('button', { name: 'Take Another' }))
    await readyShutter()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' })))
    await waitFor(() => screen.getByRole('link', { name: 'Save Photo Strip' }))
    expect(t.grab).toHaveBeenCalledTimes(8)
  })

  it('Back to Home leaves the Sweet Side', async () => {
    const { onExit } = await finishSession()
    fireEvent.click(screen.getByRole('button', { name: 'Back to Home' }))
    expect(onExit).toHaveBeenCalled()
  })

  it('under reduced motion the strip appears fully fed, silently', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }))
    const { t, booth } = await finishSession()
    expect(booth().printer.progress).toBe(1)
    expect(t.synth.printerStep).not.toHaveBeenCalled()
  })
})
