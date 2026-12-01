import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

describe('authenticated middleware', () => {
  let guard: (to: { fullPath: string }) => Promise<unknown>
  const verify = vi.fn()
  const navigate = vi.fn((value: unknown) => value)

  beforeAll(async () => {
    vi.stubGlobal('defineNuxtRouteMiddleware', (callback: unknown) => callback)
    vi.stubGlobal('useNuxtApp', () => ({ $session: { verify } }))
    vi.stubGlobal('navigateTo', navigate)
    const middleware = await import('./authenticated')
    guard = middleware.default as unknown as typeof guard
  })

  beforeEach(() => {
    verify.mockReset()
    navigate.mockClear()
  })

  it('allows a verified session', async () => {
    verify.mockResolvedValue(true)
    expect(await guard({ fullPath: '/orders' })).toBeUndefined()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('redirects with a local return URL when verification fails', async () => {
    verify.mockResolvedValue(false)
    expect(await guard({ fullPath: '/orders?page=2' })).toEqual({
      path: '/login', query: { returnUrl: '/orders?page=2' },
    })
  })

  it('does not forward an unsafe return URL', async () => {
    verify.mockResolvedValue(false)
    expect(await guard({ fullPath: '//evil.example' })).toEqual({
      path: '/login', query: { returnUrl: '/' },
    })
  })
})
