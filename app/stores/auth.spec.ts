// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from './auth'

/**
 * Builds a token fixture without claiming to sign or verify the JWT.
 * @param jti - Session identifier included in the token.
 * @param expiry - Expiration in Unix seconds.
 * @returns A compact JWT fixture.
 */
function tokenFor(jti: string, expiry = Math.floor(Date.now() / 1000) + 3600): string {
  const json = JSON.stringify({ sub: 'alex', roles: ['ADMIN'], permissions: ['PRODUCT:READ'], exp: expiry, jti })
  return `header.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.signature`
}

describe('auth session store', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    useAuthStore().clearToken()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('persists and exposes valid claims and access checks', () => {
    const store = useAuthStore()
    const token = tokenFor('first')
    expect(store.setToken(token)).toBe(true)
    expect(localStorage.getItem('nuxt-tutorial-token')).toBe(token)
    expect(store.jti).toBe('first')
    expect(store.isAuthenticated).toBe(true)
    expect(store.hasRole('ADMIN')).toBe(false)
    expect(store.hasPermission('PRODUCT:READ')).toBe(false)
    expect(store.isAdmin).toBe(false)
    store.verified = true
    expect(store.hasRole('ADMIN')).toBe(true)
    expect(store.hasPermission('PRODUCT:READ')).toBe(true)
    expect(store.isAdmin).toBe(true)
    expect(store.hasPermission('PRODUCT:DELETE')).toBe(false)
  })

  it('keeps another tab’s persistent account when switching to a tab session', () => {
    const store = useAuthStore()
    const persistent = tokenFor('persistent')
    const temporary = tokenFor('temporary')
    store.setToken(persistent)
    expect(store.setToken(temporary, false)).toBe(true)
    expect(localStorage.getItem('nuxt-tutorial-token')).toBe(persistent)
    expect(sessionStorage.getItem('nuxt-tutorial-token')).toBe(temporary)
    store.clearToken()
    expect(localStorage.getItem('nuxt-tutorial-token')).toBe(persistent)
    expect(sessionStorage.getItem('nuxt-tutorial-token')).toBeNull()
    setActivePinia(createPinia())
    useAuthStore().restoreSession()
    expect(useAuthStore().isAuthenticated).toBe(false)
  })

  it('restores a temporary token without writing it to localStorage', () => {
    const token = tokenFor('temporary')
    useAuthStore().setToken(token, false)
    setActivePinia(createPinia())
    const restored = useAuthStore()
    restored.restoreSession()
    expect(restored.jti).toBe('temporary')
    expect(restored.verified).toBe(false)
    expect(localStorage.getItem('nuxt-tutorial-token')).toBeNull()
  })

  it('rejects invalid and expired tokens', () => {
    const store = useAuthStore()
    expect(store.setToken(tokenFor(''))).toBe(false)
    expect(store.setToken(tokenFor('expired', Math.floor(Date.now() / 1000) - 1))).toBe(false)
    expect(store.isAuthenticated).toBe(false)
  })

  it('invalidates only the matching persistent session without removing a newer token', () => {
    const store = useAuthStore()
    const current = tokenFor('first')
    const replacement = tokenFor('replacement')
    store.setToken(current)
    store.verified = true
    localStorage.setItem('nuxt-tutorial-token', replacement)
    expect(store.invalidatePersistentSession(replacement)).toBe(false)
    expect(store.token).toBe(current)
    expect(store.invalidatePersistentSession(current)).toBe(true)
    expect(store.token).toBeNull()
    expect(store.isAdmin).toBe(false)
    expect(localStorage.getItem('nuxt-tutorial-token')).toBe(replacement)
  })

  it('does not invalidate a temporary session when a persistent token is removed', () => {
    const store = useAuthStore()
    const token = tokenFor('temporary')
    store.setToken(token, false)
    expect(store.invalidatePersistentSession(token)).toBe(false)
    expect(store.token).toBe(token)
  })

  it('rejects the session if tab storage cannot be written', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('unavailable') })
    const store = useAuthStore()
    expect(store.setToken(tokenFor('first'))).toBe(false)
    expect(store.storageError).toBe(true)
    expect(store.isAuthenticated).toBe(false)
  })

  it('clears reactive claims when the token expires', () => {
    vi.useFakeTimers()
    const store = useAuthStore()
    store.setToken(tokenFor('short', Math.floor(Date.now() / 1000) + 1))
    vi.advanceTimersByTime(2000)
    expect(store.isAuthenticated).toBe(false)
    expect(store.jti).toBeNull()
    expect(store.hasRole('ADMIN')).toBe(false)
  })
})
