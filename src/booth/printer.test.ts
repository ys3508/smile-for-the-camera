import { describe, expect, it, vi } from 'vitest'
import { createPrinter, PRINT_STEPS, PRINT_STEP_MS } from './printer.ts'

function setup(steps = 4) {
  const synth = { printerStep: vi.fn() }
  const log: number[] = []
  let ctl = new AbortController()
  const sleep = vi.fn(async (ms: number, signal: AbortSignal) => {
    if (signal.aborted) throw new DOMException('x', 'AbortError')
    log.push(ms)
  })
  const printer = createPrinter({ synth, sleep, signal: () => ctl.signal, steps, stepMs: 100 })
  return { printer, synth, sleep, log, abort: () => ctl.abort(), fresh: () => (ctl = new AbortController()) }
}

describe('printer', () => {
  it('uses the fast default print timing', () => {
    expect(PRINT_STEPS).toBe(12)
    expect(PRINT_STEP_MS).toBe(110)
  })

  it('feeds a full strip in small steps with four half-volume clicks', async () => {
    const t = setup(24)
    const seen: number[] = []
    t.printer.onChange((progress) => seen.push(progress))
    await t.printer.feed()
    expect(seen).toHaveLength(24)
    expect(seen[0]).toBeCloseTo(1 / 24)
    expect(seen.at(-1)).toBe(1)
    expect(t.synth.printerStep).toHaveBeenCalledTimes(4)
    expect(t.synth.printerStep.mock.calls).toEqual([[0.5], [0.5], [0.5], [0.5]])
    expect(t.log).toHaveLength(24)
    expect(t.printer.progress).toBe(1)
  })

  it('extra feeds click only on every sixth step, emit onFeed, and keep progress at 1', async () => {
    const t = setup(4)
    const fed: number[] = []
    t.printer.onFeed((n) => fed.push(n))
    await t.printer.feed()
    await t.printer.feed(2)
    expect(fed).toEqual([1, 2, 3, 4, 5, 6])
    expect(t.synth.printerStep).toHaveBeenCalledTimes(1)
    expect(t.synth.printerStep).toHaveBeenCalledWith(0.5)
    expect(t.printer.progress).toBe(1)
  })

  it('partial feeds add up, and feeds are serialised, never interleaved', async () => {
    const t = setup(4)
    const order: string[] = []
    t.printer.onFeed((n) => order.push(`step${n}`))
    await Promise.all([t.printer.feed(1), t.printer.feed(2)])
    expect(order).toEqual(['step1', 'step2', 'step3'])
    expect(t.printer.progress).toBe(0.75)
    expect(t.synth.printerStep).not.toHaveBeenCalled()
  })

  it('finish() ends active and queued feeds at once', async () => {
    let release!: () => void
    const sleep = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )
    const seen: number[] = []
    const printer = createPrinter({
      synth: { printerStep: vi.fn() },
      sleep,
      signal: () => new AbortController().signal,
      steps: 12,
      stepMs: 110,
    })
    printer.onFeed((n) => seen.push(n))
    const active = printer.feed()
    const queued = printer.feed(3)
    await Promise.resolve()
    await Promise.resolve()
    expect(seen).toEqual([1])
    printer.finish()
    expect(printer.progress).toBe(1)
    release()
    await active
    await queued
    expect(seen).toEqual([1])
  })

  it('finish() jumps to a full strip silently; reset() pulls it back', () => {
    const t = setup(4)
    t.printer.finish()
    expect(t.printer.progress).toBe(1)
    expect(t.synth.printerStep).not.toHaveBeenCalled()
    t.printer.reset()
    expect(t.printer.progress).toBe(0)
  })

  it('aborting rejects, stops stepping, and a later feed still works with a fresh signal', async () => {
    const t = setup(4)
    const p = t.printer.feed()
    t.abort()
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
    t.fresh()
    t.printer.reset()
    await t.printer.feed(1)
    expect(t.printer.progress).toBe(0.25)
    expect(t.synth.printerStep).not.toHaveBeenCalled()
  })

  it('unsubscribe stops notifications; zero or negative steps do nothing', async () => {
    const t = setup(4)
    const listener = vi.fn()
    const off = t.printer.onChange(listener)
    off()
    await t.printer.feed(0)
    await t.printer.feed(-3)
    await t.printer.feed(1)
    expect(listener).not.toHaveBeenCalled()
    expect(t.synth.printerStep).not.toHaveBeenCalled()
  })
})
