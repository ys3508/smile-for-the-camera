import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

describe('App', () => {
  it('selecting The Other Side alone stays on the homepage', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /The Other Side/ }))
    expect(screen.getByRole('heading', { name: 'Choose how to play' })).toBeTruthy()
    expect(document.querySelector('.consent-window')).toBeNull()
  })

  it('The Other Side + Just Me shows the consent card', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /The Other Side/ }))
    fireEvent.click(screen.getByRole('button', { name: /Just Me/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Open camera' }))
    expect(document.querySelector('.consent-window')).not.toBeNull()
  })

  it('The Sweet Side + Just Me opens session setup before requesting the camera', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Just Me/ }))
    expect(screen.queryByRole('heading', { name: 'Choose your world' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Make your little photo memory' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Classic Strip/ }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: /Take Photos/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('Together, Apart opens its existing invitation experience directly', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Together, Apart/ }))
    expect(screen.getByRole('heading', { name: 'Together, Apart' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Make an invitation/ })).toBeTruthy()
  })
})
