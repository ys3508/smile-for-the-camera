import { describe, expect, it, vi } from 'vitest'
import { createPrinter } from './printer.ts'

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
  it('feeds a full strip in small steps with a sound per step', async () => {
    const t = setup(4)
    const seen: number[] = []
    t.printer.onChange((p) => seen.push(p))
    await t.printer.feed()
    expect(seen).toEqual([0.25, 0.5, 0.75, 1])
    expect(t.synth.printerStep).toHaveBeenCalledTimes(4)
    expect(t.log).toEqual([100, 100, 100, 100])
    expect(t.printer.progress).toBe(1)
  })

  it('extra feeds beyond a full strip still play, emit onFeed, and keep progress at 1', async () => {
    const t = setup(4)
    const fed: number[] = []
    t.printer.onFeed((n) => fed.push(n))
    await t.printer.feed()
    await t.printer.feed(2)
    expect(fed).toEqual([1, 2, 3, 4, 5, 6])
    expect(t.synth.printerStep).toHaveBeenCalledTimes(6)
    expect(t.printer.progress).toBe(1)
  })

  it('partial feeds add up, and feeds are serialised, never interleaved', async () => {
    const t = setup(4)
    const order: string[] = []
    t.printer.onFeed((n) => order.push(`step${n}`))
    await Promise.all([t.printer.feed(1), t.printer.feed(2)])
    expect(order).toEqual(['step1', 'step2', 'step3'])
    expect(t.printer.progress).toBe(0.75)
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
    expect(t.synth.printerStep.mock.calls.length).toBeLessThan(4)
    t.fresh()
    t.printer.reset()
    await t.printer.feed(1)
    expect(t.printer.progress).toBe(0.25)
  })

  it('unsubscribe stops notifications; zero or negative steps do nothing', async () => {
    const t = setup(4)
    const l = vi.fn()
    const off = t.printer.onChange(l)
    off()
    await t.printer.feed(0)
    await t.printer.feed(-3)
    await t.printer.feed(1)
    expect(l).not.toHaveBeenCalled()
    expect(t.synth.printerStep).toHaveBeenCalledTimes(1)
  })
})
