// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../stores/auth'

/**
 * Builds a short-lived access-token fixture.
 * @param roles - Roles to include in the claims.
 * @returns A compact JWT fixture.
 */
function tokenFor(roles: string[]): string {
  const json = JSON.stringify({ sub: 'alex', jti: 'session', roles, permissions: [], exp: Math.floor(Date.now() / 1000) + 60 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

describe('admin middleware', () => {
  let guard: (to: { fullPath: string }) => Promise<unknown>
  const verify = vi.fn()
  const navigate = vi.fn((value: unknown) => value)

  beforeAll(async () => {
    vi.stubGlobal('defineNuxtRouteMiddleware', (callback: unknown) => callback)
    vi.stubGlobal('useNuxtApp', () => ({ $session: { verify } }))
    vi.stubGlobal('navigateTo', navigate)
    const middleware = await import('./admin')
    guard = middleware.default as unknown as typeof guard
  })

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    verify.mockReset()
    navigate.mockClear()
  })

  it('redirects an unverified visitor to login', async () => {
    verify.mockResolvedValue(false)
    expect(await guard({ fullPath: '/admin/users' })).toBe('/login?returnUrl=%2Fadmin%2Fusers')
  })

  it('denies a verified user without ADMIN', async () => {
    verify.mockResolvedValue(true)
    useAuthStore().setToken(tokenFor(['CUSTOMER']))
    useAuthStore().verified = true
    expect(await guard({ fullPath: '/admin/users' })).toBe('/forbidden')
  })

  it('allows a verified ADMIN', async () => {
    verify.mockResolvedValue(true)
    useAuthStore().setToken(tokenFor(['ADMIN']))
    useAuthStore().verified = true
    expect(await guard({ fullPath: '/admin/users' })).toBeUndefined()
  })
})
