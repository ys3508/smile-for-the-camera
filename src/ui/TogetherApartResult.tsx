import { useEffect, useMemo, useRef, useState } from 'react'
import type { Booth, BoothState } from '../booth/index.ts'
import { randomId, randomToken } from '../together-apart/crypto.ts'
import { blobToDataUrl, buildSharedStrip, prepareParticipantPhotos } from '../together-apart/images.ts'
import { downloadJson, parseCompletion, readLetterFile } from '../together-apart/letters.ts'
import { completeRemoteInvitation, createRemoteInvitation, remoteConfig } from '../together-apart/remote.ts'
import { INVITE_LIFETIME_MS, TOGETHER_VERSION } from '../together-apart/types.ts'
import type { CompletionLetter, Invitation } from '../together-apart/types.ts'
import type { TogetherTheme } from '../together-apart/types.ts'
import { STRIP_FILENAME } from './ResultScreen.tsx'
import { Heart, PearlChain, Star } from './Stickers.tsx'
import { Tray } from './Tray.tsx'
import { Window } from './Window.tsx'
import { BackButton } from './BackButton.tsx'

export interface TogetherApartResultProps {
  booth: Booth
  state: BoothState
  role: 'host' | 'guest'
  invitation?: Invitation
  onRetake: (index: number) => void
  onAgain: () => void
  onHome: () => void
  theme?: TogetherTheme
}

function dataDownload(value: string, filename: string) {
  return { href: value, download: filename }
}

export function TogetherApartResult({
  booth,
  state,
  role,
  invitation,
  onRetake,
  onAgain,
  onHome,
  theme = 'sweet',
}: TogetherApartResultProps) {
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [letter, setLetter] = useState<Invitation | null>(invitation ?? null)
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [strip, setStrip] = useState<string | null>(null)
  const [completion, setCompletion] = useState<CompletionLetter | null>(null)
  const completionInput = useRef<HTMLInputElement>(null)
  const remote = remoteConfig() !== null

  useEffect(() => () => booth.printer.finish(), [booth])

  const expiryLabel = useMemo(() => {
    const value = letter?.expiresAt ?? completion?.expiresAt
    return value ? new Date(value).toLocaleString() : null
  }, [completion?.expiresAt, letter?.expiresAt])

  const createInvitation = async () => {
    if (!consent) return
    try {
      setBusy(true)
      setError(null)
      const now = new Date()
      const made: Invitation = {
        version: TOGETHER_VERSION,
        kind: 'together-apart-invitation',
        invitationId: randomId(),
        guestToken: randomToken(),
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + INVITE_LIFETIME_MS).toISOString(),
        frame: state.frame,
        theme,
        photos: await prepareParticipantPhotos(state),
      }
      if (remote) {
        const session = await createRemoteInvitation(made)
        setInviteUrl(session.inviteUrl)
        setLetter({ ...made, remote: true })
      } else {
        downloadJson(made, 'together-apart-invitation.together-apart.json')
        setLetter(made)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The invitation could not be made.')
    } finally {
      setBusy(false)
    }
  }

  const finishGuest = async () => {
    if (!consent || !invitation) return
    try {
      setBusy(true)
      setError(null)
      const guestPhotos = await prepareParticipantPhotos(state)
      const blob = await buildSharedStrip(invitation.photos, guestPhotos, invitation.frame)
      const dataUrl = await blobToDataUrl(blob)
      const made: CompletionLetter = {
        version: TOGETHER_VERSION,
        kind: 'together-apart-completion',
        invitationId: invitation.invitationId,
        guestToken: invitation.guestToken,
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt,
        completedAt: new Date().toISOString(),
        frame: invitation.frame,
        theme: invitation.theme,
        photos: guestPhotos,
        strip: dataUrl,
      }
      if ('remote' in invitation) await completeRemoteInvitation(made)
      else downloadJson(made, 'together-apart-complete.together-apart.json')
      setCompletion(made)
      setStrip(dataUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The shared strip could not be made.')
    } finally {
      setBusy(false)
    }
  }

  const openCompletion = async (file: File | undefined) => {
    if (!file || !letter || 'remote' in letter) return
    try {
      setError(null)
      const made = parseCompletion(await readLetterFile(file), letter)
      setCompletion(made)
      setStrip(made.strip)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That completion could not be opened.')
    } finally {
      if (completionInput.current) completionInput.current.value = ''
    }
  }

  const copyLink = async () => {
    if (!inviteUrl) return
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
    } catch {
      setError('Copy was blocked. Select the link below and copy it manually.')
    }
  }

  const intro = role === 'host'
    ? 'These are the four photos that will be shared with your person.'
    : 'Your four photos are ready to meet the four photos in your invitation.'

  return (
    <main className="stage screen-result together-result-stage">
      <div className="device-scene result-scene">
        <Window
          variant="device"
          title="together-apart.print-studio"
          className="app-window result-window together-result-window"
          deviceControls={
            <>
              <button type="button" className="device-round device-again" onClick={onAgain}>Again</button>
            </>
          }
        >
          <div className="together-result-grid">
            <section className="together-preview-card" aria-labelledby="together-preview-title">
              <p className="t-pixel together-kicker">YOUR HALF OF THE STRIP</p>
              <h1 id="together-preview-title" className="headline">Four little moments ♡</h1>
              <p>{intro}</p>
              <Tray
                shots={state.shots}
                filter={state.filter}
                amount={state.filterAmount}
                label="Photos selected to share"
                onSelect={(index) => onRetake(index)}
              />
              {!completion && (role === 'guest' || !letter) && (
                <label className="together-consent">
                  <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
                  <span>
                    I choose to share these four photos. I understand the invitation recipient can save them, and
                    the invitation expires after seven days.
                  </span>
                </label>
              )}
            </section>

            <section className="together-action-card" aria-live="polite">
              {strip ? (
                <>
                  <h2>together at last! (˶ᵔ ᵕ ᵔ˶)</h2>
                  <img className="together-strip" src={strip} alt="Completed shared four-row photo strip" />
                  <a className="button primary" {...dataDownload(strip, `together-apart-${STRIP_FILENAME}`)}>
                    Download shared strip
                  </a>
                  {role === 'guest' && !('remote' in (invitation ?? {})) && (
                    <p className="together-note">Send the downloaded completion letter back too, so your person can open the strip.</p>
                  )}
                </>
              ) : role === 'host' && letter ? (
                <>
                  <Heart aria-hidden="true" />
                  <h2>Your invitation is sealed ♡</h2>
                  {inviteUrl ? (
                    <>
                      <p>Only someone with this unguessable link can open it.</p>
                      <label className="together-link-label">
                        Private invitation link
                        <input readOnly value={inviteUrl} onFocus={(event) => event.currentTarget.select()} />
                      </label>
                      <button type="button" className="primary" onClick={() => void copyLink()}>{copied ? 'Copied! ♡' : 'Copy private link'}</button>
                      <p>Come back here later and use “Check for photos.”</p>
                    </>
                  ) : (
                    <>
                      <p>The private server is not configured, so the working local letter was downloaded instead.</p>
                      <button type="button" onClick={() => downloadJson(letter, 'together-apart-invitation.together-apart.json')}>Download invitation again</button>
                      <button type="button" onClick={() => completionInput.current?.click()}>Open returned completion</button>
                      <input
                        ref={completionInput}
                        className="sr-only"
                        type="file"
                        accept=".together-apart.json,application/json"
                        aria-label="Choose returned Together Apart completion"
                        onChange={(event) => void openCompletion(event.target.files?.[0])}
                      />
                      <ol className="together-steps">
                        <li>Send the invitation file to your person.</li>
                        <li>They open it here, take four photos, and send the completion file back.</li>
                        <li>Open that completion above to download your shared strip.</li>
                      </ol>
                    </>
                  )}
                  {expiryLabel && <p className="together-expiry">Expires {expiryLabel}</p>}
                </>
              ) : (
                <>
                  <Star aria-hidden="true" />
                  <h2>{role === 'host' ? 'Seal your invitation' : 'Make the shared strip'}</h2>
                  <p>
                    {role === 'host'
                      ? remote
                        ? 'We’ll upload only the four selected photos to private storage after you consent.'
                        : 'Private-link hosting is not configured. A portable invitation file will be downloaded after you consent.'
                      : 'Only the four selected photos are included. Your camera stream stays on this device.'}
                  </p>
                  <button
                    type="button"
                    className="primary"
                    disabled={!consent || busy}
                    onClick={() => void (role === 'host' ? createInvitation() : finishGuest())}
                  >
                    {busy ? 'Working…' : role === 'host' ? 'I consent — make invitation' : 'I consent — join our photos'}
                  </button>
                  <p className="together-note">You can retake any thumbnail before sharing.</p>
                </>
              )}
              {error && <p role="alert" className="together-error">{error}</p>}
            </section>
          </div>
          <div className="window-action-row"><BackButton label="Back to invitations" onClick={onHome} /></div>
          <div className="device-cluster cluster-top-right" aria-hidden="true">
            <Heart className="cluster-heart pink" />
            <Star className="cluster-star" />
            <PearlChain className="cluster-pearls" />
          </div>
        </Window>
      </div>
    </main>
  )
}
