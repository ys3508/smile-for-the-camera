import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Landing } from './Landing.tsx'

describe('Landing', () => {
  it('shows exactly two entries', () => {
    render(<Landing onSweet={() => {}} />)
    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(screen.getByRole('button', { name: /The Sweet Side/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /The Other Side/ })).toBeTruthy()
  })

  it('Sweet Side starts the flow', () => {
    const onSweet = vi.fn()
    render(<Landing onSweet={onSweet} />)
    fireEvent.click(screen.getByRole('button', { name: /The Sweet Side/ }))
    expect(onSweet).toHaveBeenCalledTimes(1)
  })

  it('shows the studio window, caps line, logo, captions and footer', () => {
    render(<Landing onSweet={() => {}} />)
    expect(screen.getByText('smile-for-the-camera.exe')).toBeTruthy()
    expect(screen.getByText('A LITTLE PHOTO STUDIO')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Smile for the Camera' })).toBeTruthy()
    expect(screen.getByText('♡ enter the studio ♡')).toBeTruthy()
    expect(screen.getByText('enter if you dare...')).toBeTruthy()
    expect(screen.getByText('EST. 2003 · PRIVATE PHOTO STUDIO')).toBeTruthy()
    expect(screen.getByText('made with Kiro for Kiroween 2026')).toBeTruthy()
  })

  it('The Other Side shows the locked-door note, stays unavailable, and does nothing else', () => {
    const onSweet = vi.fn()
    render(<Landing onSweet={onSweet} />)
    const other = screen.getByRole('button', { name: /The Other Side/ })
    expect(other.getAttribute('aria-disabled')).toBe('true')
    expect((other as HTMLButtonElement).disabled).toBe(false)
    expect(screen.queryByText(/door is still locked/)).toBeNull()
    fireEvent.click(other)
    expect(screen.getByRole('status').textContent).toContain('the door is still locked ( . . )')
    expect(onSweet).not.toHaveBeenCalled()
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })

  it('the window is straight and only the polaroids tilt', () => {
    render(<Landing onSweet={() => {}} />)
    expect(document.querySelector('.window')?.className).not.toMatch(/tilt/)
    expect(document.querySelectorAll('.polaroid.tilt-l, .polaroid.tilt-r')).toHaveLength(2)
  })
})
