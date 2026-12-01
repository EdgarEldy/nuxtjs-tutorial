import { describe, expect, it } from 'vitest'
import { decodeJwt } from './jwt'

/**
 * Produces an unsigned token fixture with the UTF-8 encoding used by real JWTs.
 * @param payload - Claims to encode for a test.
 * @returns A compact token suitable for decoding tests.
 */
function tokenFor(payload: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const binary = Array.from(bytes, byte => String.fromCharCode(byte)).join('')
  const encoded = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `header.${encoded}.signature`
}

describe('decodeJwt', () => {
  const valid = {
    sub: 'élise',
    roles: ['ADMIN'],
    permissions: ['PRODUCT:READ'],
    jti: 'session-1',
    exp: 4_102_444_800,
  }

  it('decodes UTF-8 identity and access claims including the session identifier', () => {
    expect(decodeJwt(tokenFor(valid))).toEqual(valid)
  })

  it('rejects expired tokens', () => {
    expect(decodeJwt(tokenFor({ ...valid, exp: Math.floor(Date.now() / 1000) - 1 }))).toBeNull()
  })

  it.each([undefined, '', '  '])('rejects missing or blank jti %j', (jti) => {
    expect(decodeJwt(tokenFor({ ...valid, jti }))).toBeNull()
  })

  it.each(['', 'not-a-token', 'header.%%%.signature', 'header.e30.signature.extra'])(
    'rejects malformed token %j',
    (token) => {
      expect(decodeJwt(token)).toBeNull()
    },
  )

  it('rejects invalid roles and non-finite expiry values', () => {
    expect(decodeJwt(tokenFor({ ...valid, roles: ['ADMIN', 12] }))).toBeNull()
    expect(decodeJwt(tokenFor({ ...valid, exp: '4102444800' }))).toBeNull()
  })
})
