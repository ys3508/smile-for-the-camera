import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Landing } from './Landing.tsx'

describe('Landing', () => {
  it('shows both navigation dimensions and keeps the title outside the window', () => {
    render(<Landing onSolo={() => {}} onTogether={() => {}} />)

    expect(screen.getByRole('heading', { name: 'Choose your world' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Choose how to play' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /The Sweet Side/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /The Other Side/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Just Me/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Together, Apart/ })).toBeTruthy()

    const title = screen.getByRole('heading', { name: 'Smile for the Camera' })
    expect(title.closest('.window')).toBeNull()
  })

  it('selecting a world changes the world without entering an experience', () => {
    const onSolo = vi.fn()
    const onTogether = vi.fn()
    render(<Landing onSolo={onSolo} onTogether={onTogether} />)

    const other = screen.getByRole('button', { name: /The Other Side/ })
    fireEvent.click(other)

    expect(other.getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('.screen-landing')?.getAttribute('data-world')).toBe('other')
    expect(onSolo).not.toHaveBeenCalled()
    expect(onTogether).not.toHaveBeenCalled()
  })

  it('starts the selected solo world only after Just Me is chosen', () => {
    const onSolo = vi.fn()
    render(<Landing onSolo={onSolo} onTogether={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: /The Other Side/ }))
    fireEvent.click(screen.getByRole('button', { name: /Just Me/ }))
    expect(onSolo).toHaveBeenCalledWith('other')
  })

  it('opens Together, Apart directly from the Sweet Side homepage', () => {
    const onTogether = vi.fn()
    render(<Landing onSolo={() => {}} onTogether={onTogether} />)

    fireEvent.click(screen.getByRole('button', { name: /Together, Apart/ }))
    expect(onTogether).toHaveBeenCalledTimes(1)
  })

  it('clearly disables Together, Apart on The Other Side', () => {
    render(<Landing onSolo={() => {}} onTogether={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /The Other Side/ }))

    const together = screen.getByRole('button', { name: /Together, Apart/ }) as HTMLButtonElement
    expect(together.disabled).toBe(true)
    expect(screen.getByText(/isn’t available in The Other Side yet/)).toBeTruthy()
  })

  it('uses the existing layered photo-strip assets for the selected world', () => {
    render(<Landing onSolo={() => {}} onTogether={() => {}} />)
    const images = document.querySelectorAll('.mode-strip img')
    expect(images).toHaveLength(2)
    expect(images[0].getAttribute('src')).toBe('/arts/sweet-photo.webp')
    expect(images[1].getAttribute('src')).toBe('/arts/bitter-photo.webp')
  })
})
