/** Round retro camera shutter button. */
export function ShutterButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" className="shutter" onClick={onClick} disabled={disabled} aria-label="START SHOOTING">
      <span className="ring" aria-hidden="true" />
      <span className="label" aria-hidden="true">
        START
        <br />
        SHOOTING
      </span>
    </button>
  )
}
