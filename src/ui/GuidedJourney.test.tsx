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
