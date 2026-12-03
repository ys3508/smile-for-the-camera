import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ConsentCard } from './ConsentCard.tsx'
import { OtherBooth } from './OtherBooth.tsx'
import { initialView } from './otherView.ts'
import type { OtherView } from './otherView.ts'
import { ReceiptScreen } from './ReceiptScreen.tsx'
import { makeTestBooth } from './testkit.ts'

const LINES = [
  'horror themes',
  'sudden sounds or images',
  'no strobe',
  'the camera may take a photo on its own',
  'photos never leave the device',
  'Esc exits at any time',
]

describe('ConsentCard', () => {
  it('lists the six notice lines, preselects Gentle and sends the choices', () => {
    const onIntensity = vi.fn()
    const onStart = vi.fn()
    render(<ConsentCard lines={LINES} intensity="gentle" onIntensity={onIntensity} onStart={onStart} onExit={() => {}} />)
    for (const l of LINES) expect(screen.getByText(l)).toBeTruthy()
    const [gentle, full] = screen.getAllByRole('radio')
    expect(gentle.getAttribute('aria-checked')).toBe('true')
    expect(full.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(full)
    expect(onIntensity).toHaveBeenCalledWith('full')
    expect(full.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(onStart).toHaveBeenCalled()
  })
})

describe('ReceiptScreen', () => {
  it('offers Save strip and Back to the sweet side, which sends exit', () => {
    const dispatch = vi.fn()
    URL.createObjectURL = vi.fn(() => 'blob:strip')
    URL.revokeObjectURL = vi.fn()
    const view: OtherView = { ...initialView, receiptButtons: true, strip: new Blob(['x'], { type: 'image/png' }) }
    render(<ReceiptScreen booth={null} view={view} dispatch={dispatch} />)
    const save = screen.getByRole('link', { name: 'Save strip' })
    expect(save.getAttribute('download')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back to the sweet side' }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'exit' })
  })

  it('hides the buttons until the Director asks for them', () => {
    render(<ReceiptScreen booth={null} view={initialView} dispatch={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Back to the sweet side' })).toBeNull()
  })
})

describe('OtherBooth', () => {
  it('has one shutter control that runs shots 1 to 3, and none for shot 4', async () => {
    const t = makeTestBooth()
    const booth = t.make()
    booth.start().catch(() => {})
    const run = vi.spyOn(booth, 'runSequence').mockResolvedValue(undefined)
    const beforeShutter = vi.fn(async () => {})
    const view: OtherView = { ...initialView, prompt: 'smile', kaomoji: '(>ᴗ<)', chip: 'faces: 1', fade: 0.5, fadeMs: 50 }
    render(<OtherBooth booth={booth} view={view} dispatch={() => {}} beforeShutter={beforeShutter} />)
    await waitFor(() => screen.getByRole('button', { name: 'START SHOOTING' }))
    expect(screen.getAllByRole('button', { name: /shoot|shutter|fourth|4/i })).toHaveLength(1)
    expect(screen.getByText('faces: 1')).toBeTruthy()
    const wrap = screen.getByTestId('preview-wrap')
    expect(wrap.style.opacity).toBe('0.5')
    expect(parseInt(wrap.style.transition.match(/(\d+)ms/)?.[1] ?? '0', 10)).toBeGreaterThanOrEqual(200)
    fireEvent.click(screen.getByRole('button', { name: 'START SHOOTING' }))
    expect(run).toHaveBeenCalledWith({ upTo: 3, beforeShutter })
    booth.end()
  })
})
