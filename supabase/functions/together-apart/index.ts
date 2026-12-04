import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'access-control-allow-origin': Deno.env.get('ALLOWED_ORIGIN') || '*',
  'access-control-allow-headers': 'apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
}
const jsonHeaders = { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' }
const encoder = new TextEncoder()
const MAX_BODY = 8_000_000
const MAX_PHOTO_BASE64 = 2_000_000

function reply(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: jsonHeaders })
}

function token(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43,128}$/.test(value)
}

async function hash(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function image(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_PHOTO_BASE64) return false
  return /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(value)
}

function validLetter(value: unknown, kind: 'together-apart-invitation' | 'together-apart-completion') {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return v.version === 1 && v.kind === kind && typeof v.invitationId === 'string' && token(v.guestToken) &&
    typeof v.createdAt === 'string' && typeof v.expiresAt === 'string' &&
    ['doodle', 'ribbon', 'diary', 'nightmare', 'christmas', 'halloween'].includes(String(v.frame)) &&
    (v.theme === undefined || ['sweet', 'christmas', 'halloween'].includes(String(v.theme))) &&
    Array.isArray(v.photos) && v.photos.length === 4 && v.photos.every(image) &&
    (kind === 'together-apart-invitation' || image(v.strip))
}

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405)
  const length = Number(request.headers.get('content-length') || 0)
  if (length > MAX_BODY) return reply({ error: 'Request is too large.' }, 413)

  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey) return reply({ error: 'Server is not configured.' }, 503)
  const db = createClient(url, serviceKey, { auth: { persistSession: false } })

  let body: Record<string, unknown>
  try {
    const text = await request.text()
    if (encoder.encode(text).byteLength > MAX_BODY) return reply({ error: 'Request is too large.' }, 413)
    body = JSON.parse(text)
  } catch {
    return reply({ error: 'Invalid JSON.' }, 400)
  }

  try {
    if (body.action === 'create') {
      if (!validLetter(body.invitation, 'together-apart-invitation')) return reply({ error: 'Invalid invitation.' }, 400)
      const invitation = body.invitation as Record<string, unknown>
      const createdAt = Date.parse(String(invitation.createdAt))
      const expiresAt = Date.parse(String(invitation.expiresAt))
      if (!Number.isFinite(createdAt) || !Number.isFinite(expiresAt) || expiresAt <= Date.now() ||
          expiresAt - createdAt > 7 * 24 * 60 * 60 * 1000 + 5 * 60 * 1000) {
        return reply({ error: 'Invalid expiration.' }, 400)
      }
      const creatorToken = newToken()
      const guestToken = String(invitation.guestToken)
      const id = String(invitation.invitationId)
      const { error: insertError } = await db.from('together_apart_sessions').insert({
        id,
        creator_token_hash: await hash(creatorToken),
        guest_token_hash: await hash(guestToken),
        expires_at: new Date(expiresAt).toISOString(),
      })
      if (insertError) return reply({ error: 'Invitation could not be created.' }, 409)
      const { error: uploadError } = await db.storage.from('together-apart-private')
        .upload(`${id}/invitation.json`, JSON.stringify(invitation), { contentType: 'application/json', upsert: false })
      if (uploadError) {
        await db.from('together_apart_sessions').delete().eq('id', id)
        return reply({ error: 'Invitation photos could not be stored.' }, 500)
      }
      return reply({ creatorToken })
    }

    if (body.action === 'open') {
      if (!token(body.guestToken)) return reply({ error: 'Invalid invitation.' }, 400)
      const { data: session } = await db.from('together_apart_sessions').select('id, expires_at')
        .eq('guest_token_hash', await hash(body.guestToken)).gt('expires_at', new Date().toISOString()).maybeSingle()
      if (!session) return reply({ error: 'This invitation is invalid or expired.' }, 404)
      const { data, error } = await db.storage.from('together-apart-private').download(`${session.id}/invitation.json`)
      if (error || !data) return reply({ error: 'Invitation photos are unavailable.' }, 404)
      return new Response(await data.text(), { headers: jsonHeaders })
    }

    if (body.action === 'complete') {
      if (!token(body.guestToken) || !validLetter(body.completion, 'together-apart-completion')) {
        return reply({ error: 'Invalid completion.' }, 400)
      }
      const completion = body.completion as Record<string, unknown>
      if (completion.guestToken !== body.guestToken) return reply({ error: 'Permission denied.' }, 403)
      const { data: session } = await db.from('together_apart_sessions').select('id, status, expires_at')
        .eq('guest_token_hash', await hash(body.guestToken)).gt('expires_at', new Date().toISOString()).maybeSingle()
      if (!session || session.id !== completion.invitationId) return reply({ error: 'Permission denied.' }, 403)
      if (session.status !== 'waiting') return reply({ error: 'This invitation was already completed.' }, 409)
      const { error: uploadError } = await db.storage.from('together-apart-private')
        .upload(`${session.id}/completion.json`, JSON.stringify(completion), { contentType: 'application/json', upsert: false })
      if (uploadError) return reply({ error: 'Shared strip could not be stored.' }, 500)
      await db.from('together_apart_sessions').update({ status: 'complete', completed_at: new Date().toISOString() }).eq('id', session.id)
      return reply({ ok: true })
    }

    if (body.action === 'status' || body.action === 'delete') {
      if (typeof body.invitationId !== 'string' || !token(body.creatorToken)) return reply({ error: 'Permission denied.' }, 403)
      const { data: session } = await db.from('together_apart_sessions').select('id, status, expires_at')
        .eq('id', body.invitationId).eq('creator_token_hash', await hash(body.creatorToken)).maybeSingle()
      if (!session) return reply({ error: 'Permission denied.' }, 403)
      if (body.action === 'delete') {
        await db.storage.from('together-apart-private').remove([`${session.id}/invitation.json`, `${session.id}/completion.json`])
        await db.from('together_apart_sessions').delete().eq('id', session.id)
        return reply({ ok: true })
      }
      if (Date.parse(session.expires_at) <= Date.now()) return reply({ error: 'This invitation has expired.' }, 410)
      if (session.status !== 'complete') return reply({ completion: null })
      const { data, error } = await db.storage.from('together-apart-private').download(`${session.id}/completion.json`)
      if (error || !data) return reply({ error: 'Completed strip is unavailable.' }, 404)
      return reply({ completion: JSON.parse(await data.text()) })
    }

    return reply({ error: 'Unknown action.' }, 400)
  } catch {
    return reply({ error: 'Unexpected server error.' }, 500)
  }
})
