import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SweetSide } from './SweetSide.tsx'
import { validateUpload } from './uploadValidation.ts'
import { makeTestBooth } from './testkit.ts'

const photos = () => Array.from({ length: 4 }, (_, index) => new File(['photo'], `photo-${index}.png`, { type: 'image/png' }))

afterEach(() => vi.unstubAllGlobals())

describe('guided photo journey', () => {
  it('validates count, format and size before decoding local files', () => {
    expect(validateUpload(photos())).toBeNull()
    expect(validateUpload(photos().slice(0, 3))).toMatch(/exactly four/i)
    expect(validateUpload([...photos().slice(0, 3), new File(['x'], 'x.gif', { type: 'image/gif' })])).toMatch(/JPEG/i)
  })

  it('opens a camera-free upload session, preserves order, then enters the shared customizer', async () => {
    const test = makeTestBooth()
    vi.stubGlobal('createImageBitmap', vi.fn(async (_file: File) => ({ width: 800, height: 600, close: vi.fn() })))
    const { container } = render(<SweetSide guidedSetup onExit={() => {}} makeBooth={test.make} />)
    fireEvent.click(screen.getByRole('button', { name: /Upload Photos/ }))
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    fireEvent.change(input, { target: { files: photos() } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Review my photos' })))
    await waitFor(() => screen.getByRole('heading', { name: 'Keep these four?' }))
    expect(test.getUserMedia).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Customize my photos' }))
    expect(screen.getByRole('heading', { name: 'Make it yours' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'filters' })).toBeTruthy()
  })

  it('customize: no Home, Take another is tertiary, sticker sets decorate every photo', async () => {
    const test = makeTestBooth()
    vi.stubGlobal('createImageBitmap', vi.fn(async (_file: File) => ({ width: 800, height: 600, close: vi.fn() })))
    const { container } = render(<SweetSide guidedSetup onExit={() => {}} makeBooth={test.make} />)
    fireEvent.click(screen.getByRole('button', { name: /Upload Photos/ }))
    fireEvent.change(container.querySelector<HTMLInputElement>('input[type="file"]')!, { target: { files: photos() } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Review my photos' })))
    await waitFor(() => screen.getByRole('heading', { name: 'Keep these four?' }))
    fireEvent.click(screen.getByRole('button', { name: 'Customize my photos' }))
    expect(screen.queryByRole('button', { name: 'Home' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Take another' }).className).toContain('tertiary')
    fireEvent.click(screen.getByRole('tab', { name: 'stickers' }))
    const handles = () => container.querySelectorAll('.sticker-handle').length
    expect(screen.getByRole('button', { name: /Shuffle/ })).toHaveProperty('disabled', true)
    fireEvent.click(screen.getByRole('button', { name: 'Ribbons & hearts' }))
    expect(handles()).toBeGreaterThanOrEqual(12)
    expect(handles()).toBeLessThanOrEqual(20)
    expect(screen.getByRole('button', { name: /Shuffle/ })).toHaveProperty('disabled', false)
    fireEvent.click(screen.getByRole('button', { name: /Add heart/ }))
    fireEvent.click(screen.getByRole('button', { name: 'None' }))
    expect(handles()).toBe(1)
  })

  it('keeps editing controls out of the immersive camera stage', async () => {
    const test = makeTestBooth()
    render(<SweetSide guidedSetup onExit={() => {}} makeBooth={test.make} />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Open camera' })))
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    expect(screen.queryByText('Frames:')).toBeNull()
    expect(screen.queryByText('Filter:')).toBeNull()
    expect(screen.getByRole('button', { name: 'Toggle fullscreen camera' })).toBeTruthy()
  })
})
