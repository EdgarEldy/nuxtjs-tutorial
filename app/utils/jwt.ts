/** Lists the claims needed for client-side session and access checks. */
export interface JwtClaims {
  sub: string
  roles: string[]
  permissions: string[]
  exp: number
  jti: string
}

/**
 * Narrows untrusted JSON without treating arrays as claim objects.
 * @param value - The decoded JSON value.
 * @returns Whether the value can be inspected as a record.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Decodes and validates the claims required by a local session.
 * This does not verify the JWT signature; the API remains responsible for authorization.
 * @param token - The compact JWT supplied by the authentication API.
 * @returns Valid, unexpired claims, or null for malformed or incomplete tokens.
 */
export function decodeJwt(token: string): JwtClaims | null {
  try {
    const segments = token.split('.')
    const payload = segments[1]
    if (segments.length !== 3 || !payload || !/^[A-Za-z0-9_-]+$/.test(payload)) return null

    // JWT payloads use unpadded base64url and encode JSON as UTF-8 bytes.
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized.padEnd(normalized.length + ((4 - normalized.length % 4) % 4), '=')
    const bytes = Uint8Array.from(atob(padded), character => character.charCodeAt(0))
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    if (!isRecord(parsed)) return null

    const roles = parsed.roles ?? []
    const permissions = parsed.permissions ?? []
    if (!Array.isArray(roles) || !roles.every(role => typeof role === 'string')) return null
    if (!Array.isArray(permissions) || !permissions.every(permission => typeof permission === 'string')) return null
    if (typeof parsed.sub !== 'string' || !parsed.sub.trim()) return null
    if (typeof parsed.jti !== 'string' || !parsed.jti.trim()) return null
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp) || parsed.exp <= Date.now() / 1000) return null

    return { sub: parsed.sub, roles, permissions, exp: parsed.exp, jti: parsed.jti }
  } catch {
    return null
  }
}
