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
