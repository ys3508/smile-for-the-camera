export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024
const ALLOWED_UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function validateUpload(files: readonly File[]): string | null {
  if (files.length !== 4) return 'Choose exactly four photos.'
  if (files.some((file) => !ALLOWED_UPLOAD_TYPES.has(file.type))) return 'Use JPEG, PNG, or WebP photos.'
  if (files.some((file) => file.size > MAX_UPLOAD_BYTES)) return 'Each photo must be 12 MB or smaller.'
  return null
}
