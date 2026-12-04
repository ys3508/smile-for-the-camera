import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SweetSide } from './SweetSide.tsx'
import { makeTestBooth } from './testkit.ts'
import { TogetherApartResult } from './TogetherApartResult.tsx'
import type { InvitationLetter } from '../together-apart/types.ts'

describe('Together, Apart entry', () => {
  it('leaves the solo camera and opens the personal invitation screen', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    const entry = await screen.findByRole('button', { name: 'Together, Apart ♡' })
    fireEvent.click(entry)
    expect(await screen.findByRole('heading', { name: 'Together, Apart' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Make an invitation' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open invitation file' })).toBeTruthy()
    await waitFor(() => expect(t.stopped()).toBe(true))
  })

  it('starts a fresh four-shot booth for the invitation maker', async () => {
    const t = makeTestBooth()
    render(<SweetSide onExit={() => {}} makeBooth={t.make} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Together, Apart ♡' }))
    fireEvent.click(screen.getByRole('button', { name: 'Make an invitation' }))
    const shutter = await screen.findByRole('button', { name: 'START SHOOTING' })
    await waitFor(() => expect((shutter as HTMLButtonElement).disabled).toBe(false))
    expect(screen.getByText('TOGETHER, APART MODE ♡')).toBeTruthy()
    expect(t.getUserMedia).toHaveBeenCalledTimes(2)
  })

  it('requires the guest to consent before joining the two sets of photos', async () => {
    const t = makeTestBooth()
    const booth = t.make()
    await booth.start()
    await booth.runSequence()
    const photo = 'data:image/jpeg;base64,AA=='
    const invitation: InvitationLetter = {
      version: 1,
      kind: 'together-apart-invitation',
      invitationId: '11111111-1111-4111-8111-111111111111',
      guestToken: 'a'.repeat(43),
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      frame: 'doodle',
      photos: [photo, photo, photo, photo],
    }
    render(
      <TogetherApartResult
        booth={booth}
        state={booth.state}
        role="guest"
        invitation={invitation}
        onRetake={() => {}}
        onAgain={() => {}}
        onHome={() => {}}
      />,
    )
    const consent = screen.getByRole('checkbox', { name: /I choose to share these four photos/ })
    const join = screen.getByRole('button', { name: 'I consent — join our photos' }) as HTMLButtonElement
    expect(join.disabled).toBe(true)
    await act(async () => fireEvent.click(consent))
    expect(join.disabled).toBe(false)
    booth.end()
  })
})
