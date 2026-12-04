import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HorrorOverlay } from './HorrorOverlay.tsx'

describe('HorrorOverlay', () => {
  it('uses the same session entity for the first scare and final surprise', () => {
    const view = render(<HorrorOverlay moment="first-scare" side="right" entity="pink-catbat" intensity="full" />)
    expect(view.container.querySelector('[data-horror-entity]')?.getAttribute('data-horror-entity')).toBe('pink-catbat')
    expect(view.container.querySelector<HTMLImageElement>('.horror-primary-entity')?.src).toContain('/horror-assets-v2/corrupted-catbat.png')
    view.rerender(<HorrorOverlay moment="surprise" side="right" entity="pink-catbat" intensity="full" />)
    expect(view.container.querySelector('[data-horror-entity]')?.getAttribute('data-horror-entity')).toBe('pink-catbat')
    expect(view.container.querySelector('.horror-interface-invader')).toBeTruthy()
    expect(view.container.querySelector('svg')).toBeNull()
  })

  it('renders nothing while quiet and only text during fake completion', () => {
    const view = render(<HorrorOverlay moment="quiet" side="left" entity="black-moth-cat" intensity="gentle" />)
    expect(view.container.firstChild).toBeNull()
    view.rerender(<HorrorOverlay moment="fake-ending" side="left" entity="black-moth-cat" intensity="gentle" />)
    expect(view.getByText('All done! ♡')).toBeTruthy()
    expect(view.container.querySelector('.horror-primary-entity')).toBeNull()
  })
})
