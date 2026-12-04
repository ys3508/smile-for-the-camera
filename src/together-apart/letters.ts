import { FRAME_IDS } from '../booth/index.ts'
import type { CompletionLetter, InvitationLetter } from './types.ts'
import { INVITE_LIFETIME_MS, MAX_PACKAGE_BYTES, MAX_PHOTO_BYTES, TOGETHER_VERSION } from './types.ts'

function isDataImage(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= Math.ceil((MAX_PHOTO_BYTES * 4) / 3) + 64 &&
    /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(value)
  )
}

function validCommon(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    v.version === TOGETHER_VERSION &&
    typeof v.invitationId === 'string' &&
    v.invitationId.length >= 16 &&
    typeof v.guestToken === 'string' &&
    v.guestToken.length >= 32 &&
    typeof v.createdAt === 'string' &&
    typeof v.expiresAt === 'string' &&
    FRAME_IDS.includes(v.frame as never) &&
    (v.theme === undefined || ['sweet', 'christmas', 'halloween'].includes(v.theme as string)) &&
    Array.isArray(v.photos) &&
    v.photos.length === 4 &&
    v.photos.every(isDataImage)
  )
}

export function parseInvitation(text: string, now = Date.now()): InvitationLetter {
  if (new Blob([text]).size > MAX_PACKAGE_BYTES) throw new Error('That invitation file is too large.')
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('That file is not a Together, Apart invitation.')
  }
  if (!validCommon(value) || value.kind !== 'together-apart-invitation') {
    throw new Error('That file is not a valid Together, Apart invitation.')
  }
  const createdAt = Date.parse(value.createdAt as string)
  const expiresAt = Date.parse(value.expiresAt as string)
  if (
    !Number.isFinite(createdAt) ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= now ||
    expiresAt <= createdAt ||
    expiresAt - createdAt > INVITE_LIFETIME_MS + 5 * 60 * 1000
  ) {
    throw new Error('This invitation has expired. Ask your person to make a new one.')
  }
  return value as unknown as InvitationLetter
}

export function parseCompletion(text: string, expected: InvitationLetter, now = Date.now()): CompletionLetter {
  if (new Blob([text]).size > MAX_PACKAGE_BYTES) throw new Error('That completion file is too large.')
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('That file is not a Together, Apart completion.')
  }
  if (!validCommon(value) || value.kind !== 'together-apart-completion' || !isDataImage(value.strip)) {
    throw new Error('That file is not a valid Together, Apart completion.')
  }
  if (value.invitationId !== expected.invitationId || value.guestToken !== expected.guestToken) {
    throw new Error('This completion belongs to a different invitation.')
  }
  if (Date.parse(value.expiresAt as string) <= now) throw new Error('This invitation has expired.')
  return value as unknown as CompletionLetter
}

export function downloadJson(value: InvitationLetter | CompletionLetter, filename: string): void {
  const blob = new Blob([JSON.stringify(value)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

export async function readLetterFile(file: File): Promise<string> {
  if (file.size > MAX_PACKAGE_BYTES) throw new Error('That invitation file is too large.')
  return file.text()
}
