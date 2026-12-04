const TOKEN_BYTES = 32

export function randomToken(bytes = TOKEN_BYTES): string {
  const data = new Uint8Array(bytes)
  crypto.getRandomValues(data)
  let binary = ''
  for (const value of data) binary += String.fromCharCode(value)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

export function randomId(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : randomToken(18)
}
