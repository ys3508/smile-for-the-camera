import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? files(p) : [p]
  })
}

const all = files('src').filter((f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'))
const css = all.filter((f) => f.endsWith('.css') && !f.endsWith('theme.css'))
const code = all.filter((f) => /\.(ts|tsx)$/.test(f))

const COLOR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color-mix)\(/
const NAMED = /\b(?:white|black|red|green|blue|gray|grey|yellow|orange|pink|purple)\b/i

describe('style rules: visual values live only in theme.css', () => {
  it('theme.css exists and defines the variables used by the canvas', () => {
    const theme = readFileSync('src/ui/theme.css', 'utf8')
    for (const v of ['--font-pixel', '--font-hand', '--font-display', '--photo-tint', '--swatch-photo', '--frame-1-bg', '--frame-2-ink', '--frame-3-a', '--frame-4-c']) {
      expect(theme).toContain(v)
    }
  })

  it.each(css)('%s has no literal colors, shadows, radii or fonts', (f) => {
    const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(src).not.toMatch(COLOR_LITERAL)
    for (const decl of src.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)[;}]/g)) {
      const [, prop, value] = decl
      if (/^(--|\s)/.test(prop) && prop.startsWith('--')) continue
      if (/^(color|background(-color)?|border(-[a-z]+)?-color|fill|stroke|outline-color)$/.test(prop)) {
        expect(value, `${f}: ${prop}`).not.toMatch(NAMED)
      }
      if (/^(box-shadow|text-shadow|font-family)$/.test(prop)) {
        expect(value.trim(), `${f}: ${prop}`).toMatch(/^(var\(|none$|inherit$)/)
      }
      if (/radius$/.test(prop)) {
        expect(value.trim(), `${f}: ${prop}`).toMatch(/^(var\(|0$|inherit$|50%$)/)
      }
      if (/^(border|outline)(-[a-z]+)?$/.test(prop) && !/radius|width|style/.test(prop)) {
        expect(value, `${f}: ${prop}`).not.toMatch(NAMED)
      }
    }
  })

  it.each(code)('%s has no color literals or inline visual styles', (f) => {
    const src = readFileSync(f, 'utf8')
    expect(src).not.toMatch(COLOR_LITERAL)
    expect(src).not.toMatch(/\b(fontFamily|boxShadow|borderRadius)\b/)
  })

  it('main windows are never tilted, and nothing overlays the camera image', () => {
    const layout = readFileSync('src/ui/layout.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const windowRule = layout.match(/\n\.window\s*\{[^}]*\}/)?.[0] ?? ''
    expect(windowRule).not.toMatch(/rotate|--tilt/)
    expect(layout).not.toMatch(/body::(before|after)/)
    expect(layout).not.toMatch(/\.preview[^{]*::(before|after)/)
    expect(layout).not.toMatch(/blur\(|radial-gradient\([^)]*,\s*transparent\s+7/)
  })
})

describe('decay.css', () => {
  const decay = readFileSync('src/ui/decay.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

  it('never targets the preview or camera pixels', () => {
    expect(decay).not.toMatch(/preview|canvas|video|\bimg\b/)
  })

  it('turns ambient motion off under prefers-reduced-motion', () => {
    expect(decay).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation:\s*none/)
  })
})
