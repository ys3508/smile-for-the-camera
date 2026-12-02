import type { ReactNode } from 'react'

export interface WindowProps {
  title: string
  className?: string
  children: ReactNode
  /** Small controls placed in the title bar, such as Back. */
  actions?: ReactNode
  /** Heading level for the title text: the main window title is the screen's heading. */
  headingLevel?: 1 | 2
}

/** A retro application window: title bar with tiny buttons, paper body. Straight unless a `mini` modifier is used. */
export function Window({ title, className = '', children, actions, headingLevel }: WindowProps) {
  const Title = headingLevel === 1 ? 'h1' : headingLevel === 2 ? 'h2' : 'span'
  return (
    <section className={`window ${className}`.trim()}>
      <div className="window-bar">
        <Title className="window-title">{title}</Title>
        {actions}
        <span className="window-buttons" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
      <div className="window-body">{children}</div>
    </section>
  )
}
