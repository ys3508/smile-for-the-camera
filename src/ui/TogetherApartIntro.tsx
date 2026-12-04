import { useRef, useState } from 'react'
import type { InvitationLetter, SavedHostSession, TogetherTheme } from '../together-apart/types.ts'
import { parseInvitation, readLetterFile } from '../together-apart/letters.ts'
import { deleteRemoteInvitation, fetchRemoteCompletion, listHostSessions } from '../together-apart/remote.ts'
import { Bow, Heart, PixelHeart, Star } from './Stickers.tsx'
import { Window } from './Window.tsx'

export interface TogetherApartIntroProps {
  loading?: boolean
  error?: string | null
  onStartHost: () => void
  onOpenInvitation: (invitation: InvitationLetter) => void
  onOpenCompletion: (strip: string, expiresAt: string, theme?: TogetherTheme) => void
  onBack: () => void
}

export function TogetherApartIntro({
  loading = false,
  error,
  onStartHost,
  onOpenInvitation,
  onOpenCompletion,
  onBack,
}: TogetherApartIntroProps) {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [checking, setChecking] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [, setRevision] = useState(0)
  const sessions = listHostSessions()

  const openFile = async (file: File | undefined) => {
    if (!file) return
    try {
      setMessage(null)
      onOpenInvitation(parseInvitation(await readLetterFile(file)))
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'That invitation could not be opened.')
    } finally {
      if (input.current) input.current.value = ''
    }
  }

  const check = async (session: SavedHostSession) => {
    try {
      setChecking(session.invitationId)
      setMessage(null)
      const completion = await fetchRemoteCompletion(session)
      if (!completion) setMessage('Still waiting for your person’s four photos. ♡')
      else onOpenCompletion(completion.strip, completion.expiresAt, completion.theme ?? session.theme)
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'The invitation could not be checked.')
    } finally {
      setChecking(null)
    }
  }

  const remove = async (session: SavedHostSession) => {
    if (deleting !== session.invitationId) {
      setDeleting(session.invitationId)
      return
    }
    try {
      setMessage(null)
      await deleteRemoteInvitation(session)
      setDeleting(null)
      setRevision((value) => value + 1)
      setMessage('Invitation and photos deleted. They cannot be opened again.')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'The invitation could not be deleted.')
    }
  }

  return (
    <main className="stage together-stage" aria-labelledby="together-title">
      <Window
        title="together-apart.love-letter"
        className="app-window together-window"
        headingLevel={1}
        actions={
          <button type="button" className="mini-btn" onClick={onBack}>
            Back
          </button>
        }
      >
        <div className="together-letter">
          <div className="together-stamp" aria-hidden="true">
            <Heart />
          </div>
          <p className="t-pixel together-kicker">A PHOTO BOOTH LOVE LETTER</p>
          <h1 id="together-title" className="t-display">
            Together, Apart
          </h1>
          <p className="together-lede">
            Take four photos now. Send a private invitation. Your person takes four whenever they’re ready, and
            each moment meets in one strip.
          </p>

          {loading ? (
            <p role="status" className="t-pixel together-status">
              opening your invitation… ♡
            </p>
          ) : (
            <div className="together-choice-grid">
              <section className="together-choice">
                <Bow aria-hidden="true" />
                <h2>I’m starting</h2>
                <p>Take your four photos, preview them, then choose exactly what to share.</p>
                <button type="button" className="primary" onClick={onStartHost}>
                  Make an invitation
                </button>
              </section>
              <section className="together-choice">
                <PixelHeart aria-hidden="true" />
                <h2>I have a letter</h2>
                <p>Open the invitation file your person sent. It expires seven days after it was made.</p>
                <button type="button" onClick={() => input.current?.click()}>
                  Open invitation file
                </button>
                <input
                  ref={input}
                  className="sr-only"
                  type="file"
                  accept=".together-apart.json,application/json"
                  aria-label="Choose Together Apart invitation"
                  onChange={(event) => void openFile(event.target.files?.[0])}
                />
              </section>
            </div>
          )}

          {sessions.length > 0 && (
            <section className="together-sent" aria-labelledby="sent-title">
              <h2 id="sent-title">Letters you sent</h2>
              {sessions.map((session) => (
                <div className="together-sent-row" key={session.invitationId}>
                  <span>Sent {new Date(session.createdAt).toLocaleDateString()}</span>
                  <span className="together-sent-actions">
                    <button type="button" disabled={checking === session.invitationId} onClick={() => void check(session)}>
                      {checking === session.invitationId ? 'Checking…' : 'Check for photos'}
                    </button>
                    <button type="button" onClick={() => void remove(session)}>
                      {deleting === session.invitationId ? 'Really delete?' : 'Delete invitation'}
                    </button>
                  </span>
                </div>
              ))}
            </section>
          )}

          {(error || message) && <p role="alert" className="together-error">{error || message}</p>}
          <p className="together-privacy">
            <Star aria-hidden="true" /> Solo photos stay on this device. Together photos are shared only after you
            tick the consent box. No camera video or audio is ever sent.
          </p>
        </div>
      </Window>
    </main>
  )
}
