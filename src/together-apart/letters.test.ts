import { describe, expect, it } from 'vitest'
import { parseCompletion, parseInvitation } from './letters.ts'
import type { CompletionLetter, InvitationLetter } from './types.ts'

const photo = 'data:image/jpeg;base64,AA=='
const now = new Date('2026-12-03T12:00:00Z')

function invitation(over: Partial<InvitationLetter> = {}): InvitationLetter {
  return {
    version: 1,
    kind: 'together-apart-invitation',
    invitationId: '11111111-1111-4111-8111-111111111111',
    guestToken: 'a'.repeat(43),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 86_400_000).toISOString(),
    frame: 'doodle',
    photos: [photo, photo, photo, photo],
    ...over,
  }
}

function completion(invite = invitation(), over: Partial<CompletionLetter> = {}): CompletionLetter {
  return {
    ...invite,
    kind: 'together-apart-completion',
    completedAt: new Date(now.getTime() + 1000).toISOString(),
    strip: photo,
    ...over,
  }
}

describe('portable Together, Apart letters', () => {
  it('opens a valid unexpired invitation', () => {
    const value = invitation()
    expect(parseInvitation(JSON.stringify(value), now.getTime())).toEqual(value)
  })

  it('preserves a seasonal theme while remaining compatible with older theme-less letters', () => {
    expect(parseInvitation(JSON.stringify(invitation({ theme: 'christmas' })), now.getTime()).theme).toBe('christmas')
    expect(parseInvitation(JSON.stringify(invitation()), now.getTime()).theme).toBeUndefined()
    expect(() => parseInvitation(JSON.stringify({ ...invitation(), theme: 'other' }), now.getTime())).toThrow(/valid/i)
  })

  it('rejects expired and malformed invitations', () => {
    expect(() => parseInvitation(JSON.stringify(invitation({ expiresAt: now.toISOString() })), now.getTime())).toThrow(/expired/i)
    expect(() => parseInvitation('{"kind":"something-else"}', now.getTime())).toThrow(/valid/i)
    expect(() => parseInvitation('not json', now.getTime())).toThrow(/not a Together/i)
    expect(() => parseInvitation(JSON.stringify(invitation({ expiresAt: new Date(now.getTime() + 30 * 86_400_000).toISOString() })), now.getTime())).toThrow(/expired/i)
  })

  it('rejects executable or remote photo URLs', () => {
    const bad = invitation({ photos: ['https://example.test/photo.jpg', photo, photo, photo] })
    expect(() => parseInvitation(JSON.stringify(bad), now.getTime())).toThrow(/valid/i)
  })

  it('accepts only a completion bound to the original invitation token and id', () => {
    const invite = invitation()
    expect(parseCompletion(JSON.stringify(completion(invite)), invite, now.getTime()).invitationId).toBe(invite.invitationId)
    expect(() => parseCompletion(JSON.stringify(completion(invite, { guestToken: 'b'.repeat(43) })), invite, now.getTime())).toThrow(/different/i)
    expect(() => parseCompletion(JSON.stringify(completion(invite, { invitationId: '22222222-2222-4222-8222-222222222222' })), invite, now.getTime())).toThrow(/different/i)
  })
})
