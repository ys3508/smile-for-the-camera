import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { mute } from '../audio/mute.ts'

export interface WindowProps {
  title: string
  className?: string
  children: ReactNode
  /** Small controls placed in the title bar, such as Back. */
  actions?: ReactNode
  /** Large glossy controls anchored to a device window's lower-right edge. */
  deviceControls?: ReactNode
  /** Heading level for the title text: the main window title is the screen's heading. */
  headingLevel?: 1 | 2
  /** Whether to show the global sound toggle. */
  sound?: boolean
  variant?: 'window' | 'device'
}

/** A retro window, optionally wrapped as the rounded silver photo-booth device. */
export function Window({
  title,
  className = '',
  children,
  actions,
  deviceControls,
  headingLevel,
  sound = false,
  variant = 'window',
}: WindowProps) {
  const Title = headingLevel === 1 ? 'h1' : headingLevel === 2 ? 'h2' : 'span'
  const muted = useSyncExternalStore(mute.subscribe, mute.get, mute.get)
  const device = variant === 'device'
  return (
    <section className={`window ${device ? 'device-window' : ''} ${className}`.trim()}>
      <div className={device ? 'device-top-strip' : 'window-bar'}>
        {device && <span className="device-site">smileforthecamera.com</span>}
        <span className="window-icon" aria-hidden="true">
          <svg className="icon-heart" viewBox="0 0 7 6" shapeRendering="crispEdges">
            <rect x="1" y="0" width="2" height="1" fill="currentColor" />
            <rect x="4" y="0" width="2" height="1" fill="currentColor" />
            <rect x="0" y="1" width="7" height="2" fill="currentColor" />
            <rect x="1" y="3" width="5" height="1" fill="currentColor" />
            <rect x="2" y="4" width="3" height="1" fill="currentColor" />
            <rect x="3" y="5" width="1" height="1" fill="currentColor" />
          </svg>
          <svg className="icon-eye" viewBox="0 0 10 6">
            <path d="M1 3 Q5 -1 9 3 Q5 7 1 3Z" fill="none" stroke="currentColor" strokeWidth="1" />
            <circle cx="5" cy="3" r="1.4" fill="currentColor" />
          </svg>
        </span>
        <Title className="window-title">{title}</Title>
        {actions}
        {sound && (
          <button
            type="button"
            className="mini-btn sound-btn"
            aria-pressed={muted}
            onClick={() => mute.set(!muted)}
          >
            {muted ? '♪ off' : '♪ on'}
          </button>
        )}
      </div>
      <div className={device ? 'window-body device-panel' : 'window-body'}>{children}</div>
      {deviceControls && <div className="device-controls">{deviceControls}</div>}
    </section>
  )
}
