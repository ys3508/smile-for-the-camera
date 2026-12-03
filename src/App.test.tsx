import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

describe('App', () => {
  it('activating The Other Side shows the consent card', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /The Other Side/ }))
    expect(screen.queryByRole('button', { name: /The Sweet Side/ })).toBeNull()
    expect(document.querySelector('.consent-window')).not.toBeNull()
  })

  it('The Sweet Side entry still opens the Sweet Side', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /The Sweet Side/ }))
    expect(screen.queryByRole('button', { name: /The Other Side/ })).toBeNull()
  })
})
