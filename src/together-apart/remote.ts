import type { CompletionLetter, InvitationLetter, SavedHostSession } from './types.ts'

const STORAGE_KEY = 'smile-together-apart-hosts-v1'

interface RemoteConfig {
  endpoint: string
  anonKey: string
}

export function remoteConfig(): RemoteConfig | null {
  const base = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '')
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
  if (!base || !anonKey) return null
  return { endpoint: `${base}/functions/v1/together-apart`, anonKey }
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const config = remoteConfig()
  if (!config) throw new Error('Private-link sharing is not configured.')
  const response = await fetch(config.endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: config.anonKey },
    body: JSON.stringify(body),
  })
  const value = (await response.json().catch(() => ({}))) as { error?: string } & T
  if (!response.ok) throw new Error(value.error || 'The invitation server could not be reached.')
  return value
}

export async function createRemoteInvitation(invitation: InvitationLetter): Promise<SavedHostSession> {
  const result = await call<{ creatorToken: string }>({ action: 'create', invitation })
  const inviteUrl = `${location.origin}${location.pathname}#together-apart=${encodeURIComponent(invitation.guestToken)}`
  const session = {
    invitationId: invitation.invitationId,
    creatorToken: result.creatorToken,
    inviteUrl,
    expiresAt: invitation.expiresAt,
    createdAt: invitation.createdAt,
    theme: invitation.theme,
  }
  saveHostSession(session)
  return session
}

export async function fetchRemoteInvitation(guestToken: string): Promise<InvitationLetter> {
  return call<InvitationLetter>({ action: 'open', guestToken })
}

export async function completeRemoteInvitation(completion: CompletionLetter): Promise<void> {
  await call({ action: 'complete', guestToken: completion.guestToken, completion })
}

export async function fetchRemoteCompletion(session: SavedHostSession): Promise<CompletionLetter | null> {
  const value = await call<{ completion: CompletionLetter | null }>({
    action: 'status',
    invitationId: session.invitationId,
    creatorToken: session.creatorToken,
  })
  return value.completion
}

export async function deleteRemoteInvitation(session: SavedHostSession): Promise<void> {
  await call({ action: 'delete', invitationId: session.invitationId, creatorToken: session.creatorToken })
  const remaining = listHostSessions().filter((item) => item.invitationId !== session.invitationId)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining))
}

export function listHostSessions(now = Date.now()): SavedHostSession[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as SavedHostSession[]
    return value.filter((item) => Date.parse(item.expiresAt) > now)
  } catch {
    return []
  }
}

function saveHostSession(session: SavedHostSession): void {
  const current = listHostSessions().filter((item) => item.invitationId !== session.invitationId)
  localStorage.setItem(STORAGE_KEY, JSON.stringify([session, ...current].slice(0, 10)))
}
