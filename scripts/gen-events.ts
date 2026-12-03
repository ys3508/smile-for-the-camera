// Writes docs/EVENTS.md from the registry. Run with `npm run gen:events`.
// The src tree uses extensionless imports, which plain Node can't resolve, so a
// small resolve hook retries relative specifiers with a `.ts` extension.
import { register } from 'node:module'
import { writeFileSync } from 'node:fs'

const hook = `
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context)
  } catch (err) {
    if (err && err.code === 'ERR_MODULE_NOT_FOUND' && specifier.startsWith('.')) {
      return next(specifier + '.ts', context)
    }
    throw err
  }
}`
register('data:text/javascript,' + encodeURIComponent(hook), import.meta.url)

const { EVENTS } = await import('../src/director/registry.ts')
const { renderCatalog } = await import('../src/director/catalog.ts')

writeFileSync(new URL('../docs/EVENTS.md', import.meta.url), renderCatalog(EVENTS))
