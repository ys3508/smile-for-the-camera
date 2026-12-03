import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? files(p) : [p]
  })
}
const nonTest = (dir: string) =>
  files(dir).filter((x) => /\.(ts|tsx)$/.test(x) && !/\.test\.tsx?$/.test(x))
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

function scan(dirs: string[], re: RegExp): string[] {
  const bad: string[] = []
  for (const d of dirs) {
    for (const f of nonTest(d)) {
      for (const m of strip(readFileSync(f, 'utf8')).matchAll(re)) bad.push(`${f}: ${m[0]}`)
    }
  }
  return bad
}

const PURE = ['src/director', 'src/compositor', 'src/signals']

describe('privacy and dependency hygiene', () => {
  it('director, compositor and signals use no network, dialogs or design-references', () => {
    const re = /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|\balert\(|\bconfirm\(|design-references/g
    expect(scan(PURE, re)).toEqual([])
  })
  it('director, compositor and signals import no png/jpg/mp3/wav', () => {
    const re = /(?:from\s+|import\s*\(?\s*)['"][^'"]+\.(?:png|jpe?g|mp3|wav)(?:\?[^'"]*)?['"]/gi
    expect(scan(PURE, re)).toEqual([])
  })
  it('ui uses no alert( or confirm(', () => {
    expect(scan(['src/ui'], /\balert\(|\bconfirm\(/g)).toEqual([])
  })
  it('test script is not watch mode and no browser automation is used', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
    expect(pkg.scripts.test).toMatch(/vitest run/)
    expect(pkg.scripts.test).not.toMatch(/--watch/)
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).join(' ')
    expect(deps).not.toMatch(/playwright|puppeteer|cypress/)
    for (const c of ['vitest.config.ts', 'vite.config.ts'].filter(existsSync)) {
      expect(readFileSync(c, 'utf8')).not.toMatch(/watch:\s*true|browser:\s*\{[^}]*enabled:\s*true/)
    }
    const all = [...files('src'), ...(existsSync('scripts') ? files('scripts') : [])].filter(
      (f) => /\.(ts|tsx|js|mjs)$/.test(f) && f !== 'src/privacy.test.ts',
    )
    const re = /from\s+['"](?:playwright|puppeteer)|vitest\s+--watch|createServer\(/
    expect(all.filter((f) => re.test(readFileSync(f, 'utf8')))).toEqual([])
  })
})
