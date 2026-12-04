import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HorrorOverlay } from './HorrorOverlay.tsx'

describe('HorrorOverlay', () => {
  it('uses the same session entity for the first scare and final surprise', () => {
    const view = render(<HorrorOverlay moment="first-scare" side="right" entity="ghost" />)
    expect(view.container.querySelector('[data-horror-entity]')?.getAttribute('data-horror-entity')).toBe('ghost')
    view.rerender(<HorrorOverlay moment="surprise" side="right" entity="ghost" />)
    expect(view.container.querySelector('[data-horror-entity]')?.getAttribute('data-horror-entity')).toBe('ghost')
  })

  it('renders nothing while quiet and only text during fake completion', () => {
    const view = render(<HorrorOverlay moment="quiet" side="left" entity="cat" />)
    expect(view.container.firstChild).toBeNull()
    view.rerender(<HorrorOverlay moment="fake-ending" side="left" entity="cat" />)
    expect(view.getByText('all done ♡')).toBeTruthy()
    expect(view.container.querySelector('.corrupted-kawaii-visitor')).toBeNull()
  })
})
