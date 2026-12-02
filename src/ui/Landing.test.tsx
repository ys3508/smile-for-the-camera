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

  it('The Other Side is coming soon, unavailable, focusable, and does nothing', () => {
    const onSweet = vi.fn()
    render(<Landing onSweet={onSweet} />)
    const other = screen.getByRole('button', { name: /The Other Side/ })
    expect(other.getAttribute('aria-disabled')).toBe('true')
    expect(other.textContent).toMatch(/coming soon/i)
    expect((other as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(other)
    expect(onSweet).not.toHaveBeenCalled()
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })
})
