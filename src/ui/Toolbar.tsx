import { FILTER_IDS, FILTER_LABELS } from '../booth/index.ts'
import type { FilterId, FrameId } from '../booth/index.ts'
import { FramePicker } from './FramePicker.tsx'

export interface ToolbarProps {
  frame: FrameId
  filter: FilterId
  disabled: boolean
  onFrame: (id: FrameId) => void
  onFilter: (id: FilterId) => void
}

export function FilterPicker({ value, onChange, disabled }: { value: FilterId; onChange: (id: FilterId) => void; disabled?: boolean }) {
  const move = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const next = FILTER_IDS[(i + d + FILTER_IDS.length) % FILTER_IDS.length]
    onChange(next)
    const group = e.currentTarget.parentElement
    requestAnimationFrame(() => group?.querySelector<HTMLElement>(`[data-filter="${next}"]`)?.focus())
  }
  return (
    <div className="filter-picker" role="radiogroup" aria-label="Filter">
      {FILTER_IDS.map((id, i) => (
        <button
          key={id}
          type="button"
          role="radio"
          data-filter={id}
          aria-checked={id === value}
          tabIndex={id === value ? 0 : -1}
          disabled={disabled}
          className={id === value ? 'filter-option selected' : 'filter-option'}
          onClick={() => onChange(id)}
          onKeyDown={(e) => move(e, i)}
        >
          {FILTER_LABELS[id]}
        </button>
      ))}
    </div>
  )
}

/** One horizontal toolbar with two groups: Frames and Filter. */
export function Toolbar({ frame, filter, disabled, onFrame, onFilter }: ToolbarProps) {
  return (
    <div className="toolbar">
      <div className="toolbar-group">
        <span className="toolbar-label">Frames:</span>
        <FramePicker value={frame} onChange={onFrame} disabled={disabled} />
      </div>
      <div className="toolbar-group">
        <span className="toolbar-label">Filter:</span>
        <FilterPicker value={filter} onChange={onFilter} disabled={disabled} />
      </div>
    </div>
  )
}
