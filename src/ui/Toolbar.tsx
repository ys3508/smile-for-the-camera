import { useEffect, useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  WheelEvent as ReactWheelEvent,
} from 'react'
import { applyLook, lookCategories, lookLabel } from '../booth/index.ts'
import type { Look, LookSide, FrameId } from '../booth/index.ts'
import { FramePicker } from './FramePicker.tsx'

export interface ToolbarProps {
  frame: FrameId
  filter: Look
  amount: number
  disabled: boolean
  side?: LookSide
  onFrame: (id: FrameId) => void
  onFilter: (id: Look) => void
  onAmount: (amount: number) => void
}

interface FilterPickerProps {
  value: Look
  amount?: number
  onChange: (id: Look) => void
  onAmount?: (amount: number) => void
  disabled?: boolean
  side?: LookSide
}

export function FilterPicker({
  value,
  amount = 1,
  onChange,
  onAmount,
  disabled,
  side = 'sweet',
}: FilterPickerProps) {
  const categories = lookCategories(side)
  const [activeCategory, setActiveCategory] = useState(
    () => (value === 'none' ? undefined : categories.find((entry) => entry.looks.includes(value))?.id) ?? categories[0]!.id,
  )
  const previews = useRef(new Map<Look, HTMLCanvasElement>())

  useEffect(() => {
    setActiveCategory(categories[0]!.id)
  }, [side])

  useEffect(() => {
    if (value === 'none') return
    const containing = categories.find((category) => category.looks.includes(value))
    if (containing) setActiveCategory(containing.id)
  }, [value, side])

  // On opening, bring the selected category chip and look into view (the chip row and panel scroll on their own).
  const picker = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const root = picker.current
      root?.querySelector<HTMLElement>('.filter-category-tab.selected')?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
      root?.querySelector<HTMLElement>('.filter-thumbnail-row .filter-option.selected')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [side])

  const category = categories.find((entry) => entry.id === activeCategory) ?? categories[0]!
  const looks = category.looks

  useEffect(() => {
    const renderPreviews = () => {
      const source =
        document.querySelector<HTMLCanvasElement>('.filter-source-canvas') ??
        document.querySelector<HTMLCanvasElement>('.slot canvas')
      if (!source?.width || !source.height) return
      for (const look of looks) {
        const canvas = previews.current.get(look)
        const context = canvas?.getContext('2d')
        if (!canvas || !context) continue
        context.clearRect(0, 0, canvas.width, canvas.height)
        context.drawImage(source, 0, 0, canvas.width, canvas.height)
        applyLook(canvas, look, amount)
      }
    }

    renderPreviews()
    const timer = window.setInterval(renderPreviews, 600)
    return () => window.clearInterval(timer)
  }, [activeCategory, side, amount])

  const visibleRadios: readonly Look[] = ['none', ...looks]
  const move = (event: ReactKeyboardEvent, look: Look) => {
    const direction =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0
    if (!direction) return
    event.preventDefault()
    const index = visibleRadios.indexOf(look)
    const next = visibleRadios[(index + direction + visibleRadios.length) % visibleRadios.length]!
    onChange(next)
    requestAnimationFrame(() =>
      event.currentTarget
        .closest('[role="radiogroup"]')
        ?.querySelector<HTMLElement>(`[data-filter="${next}"]`)
        ?.focus(),
    )
  }

  const radio = (look: Look, className = 'filter-option') => {
    const label = lookLabel(look)
    return (
      <button
        key={look}
        type="button"
        role="radio"
        aria-label={label}
        data-filter={look}
        aria-checked={look === value}
        tabIndex={look === value ? 0 : -1}
        disabled={disabled}
        className={look === value ? `${className} selected` : className}
        onClick={(event) => {
          onChange(look)
          if (event.detail > 0) event.currentTarget.blur()
        }}
        onKeyDown={(event) => move(event, look)}
      >
        {look !== 'none' && (
          <canvas
            ref={(canvas) => {
              if (canvas) previews.current.set(look, canvas)
              else previews.current.delete(look)
            }}
            width={160}
            height={120}
            aria-hidden="true"
          />
        )}
        <span>{label}</span>
      </button>
    )
  }

  const scrollHorizontally = (event: ReactWheelEvent<HTMLDivElement>) => {
    const row = event.currentTarget
    if (row.scrollWidth <= row.clientWidth) return
    event.preventDefault()
    row.scrollLeft += Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX
  }

  return (
    <div className="filter-editor">
      <div className="filter-picker" role="radiogroup" aria-label="Filter" ref={picker}>
        <div className="filter-category-bar" onWheel={scrollHorizontally}>
          {radio('none', 'filter-option filter-original')}
          <div className="filter-category-tabs" role="tablist" aria-label="Look categories">
            {categories.map((entry) => (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={entry.id === category.id}
                className={entry.id === category.id ? 'filter-category-tab selected' : 'filter-category-tab'}
                onClick={() => setActiveCategory(entry.id)}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>
        <div className="filter-thumbnail-row" onWheel={scrollHorizontally}>
          {looks.map((look) => radio(look))}
        </div>
      </div>
      {value !== 'none' && (
        <label className="filter-intensity">
          <span>Intensity</span>
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(amount * 100)}
            disabled={disabled}
            aria-label="Intensity"
            onChange={(event) => onAmount?.(Number(event.currentTarget.value) / 100)}
          />
          <output>{Math.round(amount * 100)}</output>
        </label>
      )}
    </div>
  )
}

/** One horizontal toolbar with two groups: Frames and Filter. */
export function Toolbar({
  frame,
  filter,
  amount,
  disabled,
  side = 'sweet',
  onFrame,
  onFilter,
  onAmount,
}: ToolbarProps) {
  return (
    <div className="toolbar">
      <div className="toolbar-group">
        <span className="toolbar-label">Frames:</span>
        <FramePicker value={frame} onChange={onFrame} disabled={disabled} />
      </div>
      <div className="toolbar-group filter-toolbar-group">
        <span className="toolbar-label">Filter:</span>
        <FilterPicker
          value={filter}
          amount={amount}
          onChange={onFilter}
          onAmount={onAmount}
          disabled={disabled}
          side={side}
        />
      </div>
    </div>
  )
}
