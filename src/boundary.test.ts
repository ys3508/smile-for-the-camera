import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? files(p) : [p]
  })
}

const importRe = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g

describe('module boundaries', () => {
  for (const dir of ['src/booth', 'src/audio']) {
    it(`${dir} never imports director`, () => {
      const bad: string[] = []
      for (const f of files(dir).filter((x) => /\.(ts|tsx)$/.test(x) && !x.endsWith('.test.ts'))) {
        const src = readFileSync(f, 'utf8')
        for (const m of src.matchAll(importRe)) {
          if (/director/i.test(m[1])) bad.push(`${f}: ${m[1]}`)
        }
      }
      expect(bad).toEqual([])
    })
  }
  it('src/booth does not import ui or react', () => {
    const bad: string[] = []
    for (const f of files('src/booth').filter((x) => /\.(ts|tsx)$/.test(x) && !x.endsWith('.test.ts'))) {
      for (const m of readFileSync(f, 'utf8').matchAll(importRe)) {
        if (/(^|\/)ui(\/|$)|^react/.test(m[1])) bad.push(`${f}: ${m[1]}`)
      }
    }
    expect(bad).toEqual([])
  })
})

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

/** Runtime (non-type-only) import specifiers. */
function runtimeImports(src: string): string[] {
  const out: string[] = []
  const re = /\b(?:import|export)\s+(type\s+)?(?:[^'";]*?\bfrom\s+)?['"]([^'"]+)['"]/g
  for (const m of stripComments(src).matchAll(re)) if (!m[1]) out.push(m[2])
  return out
}

describe('director pure-core boundaries', () => {
  const core = [
    'src/director/machine.ts',
    'src/director/timeline.ts',
    'src/director/registry.ts',
    ...files('src/director/events').filter((f) => f.endsWith('.event.ts')),
  ]
  it('imports no react, ui, audio or booth at runtime', () => {
    const bad: string[] = []
    for (const f of core) {
      for (const spec of runtimeImports(readFileSync(f, 'utf8'))) {
        if (/^react(-dom)?(\/|$)|(^|\/)(ui|audio|booth)(\/|$)/.test(spec)) bad.push(`${f}: ${spec}`)
      }
    }
    expect(bad).toEqual([])
  })
  it('uses no bare timers or browser globals', () => {
    const bad: string[] = []
    for (const f of core) {
      const src = stripComments(readFileSync(f, 'utf8'))
      for (const m of src.matchAll(/(?<![.\w])(setTimeout|setInterval|document|window|AudioContext)\b/g)) {
        bad.push(`${f}: ${m[1]}`)
      }
    }
    expect(bad).toEqual([])
  })
  it('src/signals imports no @mediapipe', () => {
    const bad: string[] = []
    for (const f of files('src/signals').filter((x) => /\.(ts|tsx)$/.test(x))) {
      for (const m of readFileSync(f, 'utf8').matchAll(importRe)) {
        if (m[1].includes('@mediapipe')) bad.push(`${f}: ${m[1]}`)
      }
    }
    expect(bad).toEqual([])
  })
  it('src/booth (including tests) never imports src/director', () => {
    const bad: string[] = []
    for (const f of files('src/booth').filter((x) => /\.(ts|tsx)$/.test(x))) {
      for (const m of readFileSync(f, 'utf8').matchAll(importRe)) {
        if (/director/i.test(m[1])) bad.push(`${f}: ${m[1]}`)
      }
    }
    expect(bad).toEqual([])
  })
})
