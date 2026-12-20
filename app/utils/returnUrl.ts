/**
 * Restricts a return URL to a local route before it is used for navigation.
 * @param value - An untrusted route query value.
 * @param fallback - A known local route to use when the value is unsafe.
 * @returns A local path or the fallback.
 */
export function safeReturnUrl(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return fallback
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback

  // Encoded separators can become an external URL if another navigation layer decodes them.
  const path = value.split(/[?#]/, 1)[0] ?? ''
  if (/%(?:2f|5c|25|0[0-9a-f]|1[0-9a-f]|7f)/i.test(path)) return fallback

  try {
    const origin = 'https://local.invalid'
    const parsed = new URL(value, origin)
    return parsed.origin === origin ? value : fallback
  } catch {
    return fallback
  }
}
