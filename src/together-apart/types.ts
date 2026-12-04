import type { FrameId } from '../booth/index.ts'

export const TOGETHER_VERSION = 1
export const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000
export const MAX_PHOTO_BYTES = 1_500_000
export const MAX_PACKAGE_BYTES = 8_000_000
export type TogetherTheme = 'sweet' | 'christmas' | 'halloween'

export interface ParticipantPhotos {
  photos: [string, string, string, string]
}

export interface InvitationLetter extends ParticipantPhotos {
  version: typeof TOGETHER_VERSION
  kind: 'together-apart-invitation'
  invitationId: string
  guestToken: string
  createdAt: string
  expiresAt: string
  frame: FrameId
  theme?: TogetherTheme
}

export interface CompletionLetter extends ParticipantPhotos {
  version: typeof TOGETHER_VERSION
  kind: 'together-apart-completion'
  invitationId: string
  guestToken: string
  createdAt: string
  expiresAt: string
  completedAt: string
  frame: FrameId
  theme?: TogetherTheme
  strip: string
}

export interface RemoteInvitation extends InvitationLetter {
  remote: true
}

export type Invitation = InvitationLetter | RemoteInvitation

export interface SavedHostSession {
  invitationId: string
  creatorToken: string
  inviteUrl: string
  expiresAt: string
  createdAt: string
  theme?: TogetherTheme
}
