import type { ReactNode } from 'react'

export interface WindowProps {
  title: string
  className?: string
  children: ReactNode
}

/** An old-OS window: title bar with tiny buttons, paper body. Purely presentational. */
export function Window({ title, className = '', children }: WindowProps) {
  return (
    <section className={`window ${className}`.trim()}>
      <div className="window-bar" aria-hidden="true">
        <span>{title}</span>
        <span className="window-buttons">
          <i />
          <i />
          <i />
        </span>
      </div>
      <div className="window-body">{children}</div>
    </section>
  )
}

/** Fake address bar in outline pixel type. */
export function AddressBar({ path }: { path: string }) {
  return (
    <div className="addressbar" aria-hidden="true">
      {`smile-for-the-camera://${path}`}
    </div>
  )
}

/** Thin hot-accent line with square nodes, linking related windows. */
export function Connector() {
  return <span className="connector" aria-hidden="true" />
}
