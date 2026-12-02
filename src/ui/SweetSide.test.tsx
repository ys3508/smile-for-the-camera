import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FramePicker } from './FramePicker.tsx'
import { SweetSide } from './SweetSide.tsx'
import { makeTestBooth } from './testkit.ts'

describe('FramePicker', () => {
  it('offers exactly four frames, marks the selected one, supports keyboard', () => {
    const onChange = vi.fn()
    render(<FramePicker value="doodle" onChange={onChange} />)
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(4)
    expect(radios.map((r) => r.textContent)).toEqual(['Doodle Purikura', 'Ribbon Scrapbook', 'Digital Diary', 'Sweet Nightmare'])
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false'])
    fireEvent.keyDown(radios[0], { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith('ribbon')
    fireEvent.click(radios[2])
    expect(onChange).toHaveBeenCalledWith('diary')
  })
})

describe('SweetSide setup', () => {
  it('lays out the studio window, preview badge, panel, shutter and toolbar', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('radiogroup', { name: 'Frame' }))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('♥ THE SWEET SIDE — photo studio.exe')
    expect(screen.getByText('● LIVE')).toBeTruthy()
    expect(screen.getByText('SHOT 01 / 04')).toBeTruthy()
    expect(screen.getByText('smile for the camera (>ᴗ<)')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Your photos ♡' })).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'START SHOOTING' })).toBeTruthy()
    expect(screen.getByText('Timer 3s')).toBeTruthy()
    expect(screen.getByText('Frames:')).toBeTruthy()
    expect(screen.getByText('Filter:')).toBeTruthy()
    expect(document.querySelector('.window')?.className).not.toMatch(/tilt|mini/)
  })

  it('shows loading, then a mirrored preview and the frame picker; first frame is default', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('radiogroup', { name: 'Frame' }))
    const frames = within(screen.getByRole('radiogroup', { name: 'Frame' })).getAllByRole('radio')
    expect(frames).toHaveLength(4)
    expect(frames[0].getAttribute('aria-checked')).toBe('true')
    const filters = within(screen.getByRole('radiogroup', { name: 'Filter' })).getAllByRole('radio')
    expect(filters.map((f) => f.textContent)).toEqual(['Soft Glow', 'Vintage', 'B&W', 'None'])
    expect(filters[0].getAttribute('aria-checked')).toBe('true')
    expect(document.querySelector('.preview video')).toBe(t.video)
    expect(t.getUserMedia).toHaveBeenCalledTimes(1)
    expect((t.getUserMedia.mock.calls[0] as unknown[])[0]).toMatchObject({ audio: false })
  })

  it('changing the frame updates the selection', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('radiogroup', { name: 'Frame' }))
    const frames = () => within(screen.getByRole('radiogroup', { name: 'Frame' })).getAllByRole('radio')
    await act(async () => fireEvent.click(frames()[1]))
    expect(frames()[1].getAttribute('aria-checked')).toBe('true')
    const filters = () => within(screen.getByRole('radiogroup', { name: 'Filter' })).getAllByRole('radio')
    await act(async () => fireEvent.click(filters()[2]))
    expect(filters()[2].getAttribute('aria-checked')).toBe('true')
    expect(t.getUserMedia).toHaveBeenCalledTimes(1)
  })

  it('Back stops the camera tracks and calls onExit', async () => {
    const t = makeTestBooth()
    const onExit = vi.fn()
    const { unmount } = render(<SweetSide onExit={onExit} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('radiogroup', { name: 'Frame' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onExit).toHaveBeenCalled()
    unmount()
    expect(t.stopped()).toBe(true)
  })
})
