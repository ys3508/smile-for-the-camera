import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mute } from '../audio/mute.ts'
import { FramePicker } from './FramePicker.tsx'
import { SweetSide } from './SweetSide.tsx'
import { makeTestBooth } from './testkit.ts'

afterEach(() => mute.set(false))

async function readyShutter() {
  return waitFor(() => {
    const shutter = screen.getByRole('button', { name: 'START SHOOTING' }) as HTMLButtonElement
    expect(shutter.disabled).toBe(false)
    return shutter
  })
}

describe('FramePicker', () => {
  it('offers the original and seasonal frames, marks the selected one, supports keyboard', () => {
    const onChange = vi.fn()
    render(<FramePicker value="doodle" onChange={onChange} />)
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(6)
    expect(radios.map((r) => r.textContent)).toEqual(['Doodle Purikura', 'Ribbon Scrapbook', 'Digital Diary', 'Sweet Nightmare', 'Christmas Keepsake', 'Moonlit Halloween'])
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false'])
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
    await readyShutter()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('♥ THE SWEET SIDE — photo studio.exe')
    expect(screen.getByText('● LIVE')).toBeTruthy()
    expect(screen.getByText('SHOT 01 / 04')).toBeTruthy()
    expect(screen.getByText('smile for the camera (>ᴗ<)')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Your photos ♡' })).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'START SHOOTING' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '♪ on' }).className).toContain('sound-btn')
    expect(screen.queryByRole('button', { name: /Sound ♫/ })).toBeNull()
    expect(screen.getByText('Timer 2.1s')).toBeTruthy()
    expect(screen.queryByLabelText('Notepad')).toBeNull()
    expect(screen.queryByText('pls smile!')).toBeNull()
    expect(screen.queryByText("don't blink :3")).toBeNull()
    expect(screen.getByText('Frames:')).toBeTruthy()
    expect(screen.getByText('Filter:')).toBeTruthy()
    expect(t.synth.setCap).toHaveBeenCalledWith(0.3)
    expect(document.querySelector('.window')?.className).not.toMatch(/tilt|mini/)
  })

  it('shows loading, then a mirrored preview and the frame picker; first frame is default', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await readyShutter()
    const frames = within(screen.getByRole('radiogroup', { name: 'Frame' })).getAllByRole('radio')
    expect(frames).toHaveLength(6)
    expect(frames[0].getAttribute('aria-checked')).toBe('true')
    const filters = within(screen.getByRole('radiogroup', { name: 'Filter' })).getAllByRole('radio')
    expect(filters.map((f) => f.textContent)).toEqual([
      'Original',
      'Selfie Glow',
      'Beauty Bright',
      'Portrait Glow',
      'Airy',
      'Peach',
      'Milk Tea',
      'Blush',
      'Pearl White',
      'Sakura',
      'Cream',
      'Muted Pink',
      'Peach Sorbet',
      'Cotton Candy',
      'Warm CCD',
      'Cold CCD',
      'Soft Glow',
    ])
    expect(filters[0].getAttribute('aria-checked')).toBe('true')
    expect(document.querySelector('.preview video')).toBe(t.video)
    expect(t.getUserMedia).toHaveBeenCalledTimes(1)
    expect((t.getUserMedia.mock.calls[0] as unknown[])[0]).toMatchObject({ audio: false })
  })

  it('changing the frame updates the selection', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await readyShutter()
    const frames = () => within(screen.getByRole('radiogroup', { name: 'Frame' })).getAllByRole('radio')
    await act(async () => fireEvent.click(frames()[1]))
    expect(frames()[1].getAttribute('aria-checked')).toBe('true')
    const filters = () => within(screen.getByRole('radiogroup', { name: 'Filter' })).getAllByRole('radio')
    await act(async () => fireEvent.click(filters()[2]))
    expect(filters()[2].getAttribute('aria-checked')).toBe('true')
    expect(t.getUserMedia).toHaveBeenCalledTimes(1)
  })

  it('the title-bar sound button controls the global in-memory mute', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getByRole('button', { name: '♪ on' }))
    const sound = screen.getByRole('button', { name: '♪ on' })
    expect(sound.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(sound)
    expect(mute.get()).toBe(true)
    expect(screen.getByRole('button', { name: '♪ off' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('Back stops the camera tracks and calls onExit', async () => {
    const t = makeTestBooth()
    const onExit = vi.fn()
    const { unmount } = render(<SweetSide onExit={onExit} makeBooth={t.make} />)
    await readyShutter()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onExit).toHaveBeenCalled()
    unmount()
    expect(t.stopped()).toBe(true)
  })
})
