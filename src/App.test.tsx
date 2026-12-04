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

  it('The Other Side + Just Me opens the shared session setup', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /The Other Side/ }))
    fireEvent.click(screen.getByRole('button', { name: /Just Me/ }))
    expect(screen.getByRole('heading', { name: 'Make your little photo memory' })).toBeTruthy()
    expect(screen.getByLabelText('The Other Side notice')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Gentle|Full/ })).toBeNull()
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

  it.each([
    ['CHRISTMAS.EXE', 'christmas'],
    ['HALLOWEEN.EXE', 'halloween'],
  ])('%s enters the shared setup without horror consent', (edition, theme) => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: new RegExp(edition) }))
    fireEvent.click(screen.getByRole('button', { name: /Just Me/ }))
    expect(document.documentElement.dataset.theme).toBe(theme)
    expect(screen.getByRole('heading', { name: 'Make your little photo memory' })).toBeTruthy()
    expect(screen.queryByLabelText('The Other Side notice')).toBeNull()
  })

  it('carries the Christmas theme into Together, Apart', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /CHRISTMAS.EXE/ }))
    fireEvent.click(screen.getByRole('button', { name: /Together, Apart/ }))
    expect(document.documentElement.dataset.theme).toBe('christmas')
    expect(screen.getByRole('heading', { name: 'Together, Apart' })).toBeTruthy()
  })
})
