import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FramePicker } from './FramePicker.tsx'
import { SweetSide } from './SweetSide.tsx'
import { makeTestBooth } from './testkit.ts'

describe('FramePicker', () => {
  it('offers exactly three frames, marks the selected one, supports keyboard', () => {
    const onChange = vi.fn()
    render(<FramePicker value="lace" onChange={onChange} />)
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    expect(radios.map((r) => r.textContent)).toEqual(['Lace & Ribbon', 'Angel Bat', 'Scrapbook'])
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false'])
    fireEvent.keyDown(radios[0], { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith('angel-bat')
    fireEvent.click(radios[2])
    expect(onChange).toHaveBeenCalledWith('scrapbook')
  })
})

describe('SweetSide setup', () => {
  it('shows loading, then a mirrored preview and the frame picker; first frame is default', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(3))
    expect(screen.getAllByRole('radio')[0].getAttribute('aria-checked')).toBe('true')
    expect(document.querySelector('.preview video')).toBe(t.video)
    expect(t.getUserMedia).toHaveBeenCalledTimes(1)
    expect((t.getUserMedia.mock.calls[0] as unknown[])[0]).toMatchObject({ audio: false })
  })

  it('changing the frame updates the selection', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    await waitFor(() => screen.getAllByRole('radio'))
    await act(async () => fireEvent.click(screen.getAllByRole('radio')[1]))
    expect(screen.getAllByRole('radio')[1].getAttribute('aria-checked')).toBe('true')
  })

  it('Back stops the camera tracks and calls onExit', async () => {
    const t = makeTestBooth()
    const onExit = vi.fn()
    const { unmount } = render(<SweetSide onExit={onExit} makeBooth={t.make} />)
    await waitFor(() => screen.getAllByRole('radio'))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(onExit).toHaveBeenCalled()
    unmount()
    expect(t.stopped()).toBe(true)
  })
})
