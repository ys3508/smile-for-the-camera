/**
 * The one Back control used on every screen except the landing page.
 * It sits bottom-left of a window's action row (or top-left of the content when there is no action row).
 * The arrow is decorative, so the accessible name is just the destination ("Home", "Exit", ...).
 */
export function BackButton({ label, onClick, className = '' }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" className={`back-btn ${className}`.trim()} onClick={onClick}>
      <span aria-hidden="true">← </span>
      {label}
    </button>
  )
}
