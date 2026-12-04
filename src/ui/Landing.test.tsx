import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Landing } from './Landing.tsx'

describe('Landing', () => {
  it('shows exactly two entries', () => {
    render(<Landing onSweet={() => {}} onOther={() => {}} />)
    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(screen.getByRole('button', { name: /The Sweet Side/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /The Other Side/ })).toBeTruthy()
  })

  it('Sweet Side starts the flow', () => {
    const onSweet = vi.fn()
    render(<Landing onSweet={onSweet} onOther={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /The Sweet Side/ }))
    expect(onSweet).toHaveBeenCalledTimes(1)
  })

  it('shows the studio window, caps line, logo, captions and footer', () => {
    render(<Landing onSweet={() => {}} onOther={() => {}} />)
    expect(screen.getByText('smile-for-the-camera.exe')).toBeTruthy()
    expect(screen.getByText('A LITTLE PHOTO STUDIO')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Smile for the Camera' })).toBeTruthy()
    expect(screen.getByText('♡ enter the studio ♡')).toBeTruthy()
    expect(screen.getByText('enter if you dare...')).toBeTruthy()
    expect(screen.getByText('EST. 2003 · PRIVATE PHOTO STUDIO')).toBeTruthy()
    expect(screen.getByText('made with Kiro for Kiroween 2026')).toBeTruthy()
  })

  it('uses one layered photo-strip slot for both worlds', () => {
    render(<Landing onSweet={() => {}} onOther={() => {}} />)
    const slots = document.querySelectorAll('.mode-strip')
    expect(slots).toHaveLength(1)
    const images = slots[0].querySelectorAll('img')
    expect(images).toHaveLength(2)
    expect(images[0].getAttribute('src')).toBe('/arts/sweet-photo.webp')
    expect(images[1].getAttribute('src')).toBe('/arts/bitter-photo.webp')
  })

  it('The Other Side is an enabled, focusable button that calls onOther only', () => {
    const onSweet = vi.fn()
    const onOther = vi.fn()
    render(<Landing onSweet={onSweet} onOther={onOther} />)
    const other = screen.getByRole('button', { name: /The Other Side/ }) as HTMLButtonElement
    expect(other.disabled).toBe(false)
    expect(other.getAttribute('aria-disabled')).toBeNull()
    expect(other.tabIndex).toBeGreaterThanOrEqual(0)
    other.focus()
    expect(document.activeElement).toBe(other)
    expect(screen.queryByText(/door is still locked/)).toBeNull()
    fireEvent.click(other)
    expect(onOther).toHaveBeenCalledTimes(1)
    expect(onSweet).not.toHaveBeenCalled()
    expect(screen.queryByText(/door is still locked/)).toBeNull()
  })
  it('the window is straight and only the polaroids tilt', () => {
    render(<Landing onSweet={() => {}} onOther={() => {}} />)
    expect(document.querySelector('.window')?.className).not.toMatch(/tilt/)
    expect(document.querySelectorAll('.polaroid.tilt-l, .polaroid.tilt-r')).toHaveLength(2)
  })
})
