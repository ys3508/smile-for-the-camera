import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Landing } from './Landing.tsx'

describe('Landing', () => {
  it('uses one reversible world card and keeps the title outside the window', () => {
    render(<Landing onSolo={() => {}} onTogether={() => {}} />)

    expect(screen.getByRole('heading', { name: 'Choose your world' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Choose how to play' })).toBeTruthy()
    expect(screen.getAllByRole('button').filter((button) => button.classList.contains('flip-world-card'))).toHaveLength(1)
    expect(screen.getByRole('button', { name: /The Sweet Side card/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Just Me/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Together, Apart/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /CHRISTMAS.EXE/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /HALLOWEEN.EXE/ })).toBeTruthy()

    const title = screen.getByRole('heading', { name: 'Smile for the Camera' })
    expect(title.closest('.window')).toBeNull()
  })

  it('flipping the card changes the world without entering an experience', () => {
    const onSolo = vi.fn()
    const onTogether = vi.fn()
    render(<Landing onSolo={onSolo} onTogether={onTogether} />)

    fireEvent.click(screen.getByRole('button', { name: /flip to The Other Side/i }))

    expect(screen.getByRole('button', { name: /The Other Side card/i }).getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('.screen-landing')?.getAttribute('data-world')).toBe('other')
    expect(onSolo).not.toHaveBeenCalled()
    expect(onTogether).not.toHaveBeenCalled()
  })

  it('starts the selected solo theme only after Just Me is chosen', () => {
    const onSolo = vi.fn()
    render(<Landing onSolo={onSolo} onTogether={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: /flip to The Other Side/i }))
    fireEvent.click(screen.getByRole('button', { name: /Just Me/ }))
    expect(onSolo).toHaveBeenCalledWith('other')
  })

  it('opens Together, Apart with the active theme', () => {
    const onTogether = vi.fn()
    render(<Landing onSolo={() => {}} onTogether={onTogether} />)

    fireEvent.click(screen.getByRole('button', { name: /CHRISTMAS.EXE/ }))
    fireEvent.click(screen.getByRole('button', { name: /Together, Apart/ }))
    expect(onTogether).toHaveBeenCalledWith('christmas')
  })

  it('keeps seasonal desktop artwork hidden until an edition is opened', () => {
    const { container } = render(<Landing onSolo={() => {}} onTogether={() => {}} />)

    expect(container.querySelectorAll('.season-teaser')).toHaveLength(2)
    expect(container.querySelector('.season-preview')).toBeNull()
    const launchers = Array.from(container.querySelectorAll('.season-window'))
    expect(launchers.every((launcher) => !launcher.getAttribute('style')?.includes('desktop-3344x1882'))).toBe(true)
    expect(launchers.every((launcher) => !launcher.getAttribute('style')?.includes('wallpaper-3344x1882'))).toBe(true)
  })

  it('clearly disables Together, Apart only on The Other Side', () => {
    render(<Landing onSolo={() => {}} onTogether={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /flip to The Other Side/i }))

    const together = screen.getByRole('button', { name: /Together, Apart/ }) as HTMLButtonElement
    expect(together.disabled).toBe(true)
    expect(screen.getByText(/isn’t available in The Other Side/)).toBeTruthy()
  })

  it('opens a standalone seasonal welcome and returns to Main Studio without refreshing', () => {
    render(<Landing onSolo={() => {}} onTogether={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /HALLOWEEN.EXE/ }))

    expect(document.querySelector('.screen-landing')?.getAttribute('data-theme')).toBe('halloween')
    expect(screen.getByRole('heading', { name: 'Halloween Edition' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Choose your world' })).toBeNull()
    expect(document.querySelector('.flip-world-card')).toBeNull()
    expect(screen.queryByRole('button', { name: /CHRISTMAS.EXE/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /HALLOWEEN.EXE/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Just Me/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Together, Apart/ })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Return to Main Studio/i }))
    expect(document.querySelector('.screen-landing')?.getAttribute('data-theme')).toBe('sweet')
    expect(screen.getByRole('heading', { name: 'Choose your world' })).toBeTruthy()
  })
})
