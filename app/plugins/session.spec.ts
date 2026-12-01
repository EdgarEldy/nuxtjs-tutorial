// @vitest-environment jsdom
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../stores/auth'

interface TestApp {
  $pinia: Pinia
  $api: { get: ReturnType<typeof vi.fn>; post: ReturnType<typeof vi.fn> }
  hook: ReturnType<typeof vi.fn>
  runWithContext: <T>(callback: () => T) => T
}

/**
 * Builds an unsigned token for a known session.
 * @param jti - Session identifier.
 * @returns A compact JWT fixture.
 */
function tokenFor(jti: string): string {
  const json = JSON.stringify({ sub: 'alex', jti, roles: [], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

describe('session plugin', () => {
  let factory: (app: TestApp) => { provide: { session: { verify: () => Promise<boolean>; logout: () => Promise<boolean> } } }
  const show = vi.fn()

  beforeAll(async () => {
    vi.stubGlobal('defineNuxtPlugin', (callback: unknown) => callback)
    vi.stubGlobal('useSnackbar', () => ({ show }))
    const plugin = await import('./session.client')
    factory = plugin.default as unknown as typeof factory
  })

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    show.mockReset()
  })

  afterEach(() => useAuthStore().clearToken())

  /**
   * Builds a session plugin using a test-local store and fake API.
   * @returns The store, API spies and session actions.
   */
  function setup() {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useAuthStore(pinia)
    const api = { get: vi.fn(), post: vi.fn() }
    const app: TestApp = { $pinia: pinia, $api: api, hook: vi.fn(), runWithContext: callback => callback() }
    return { store, api, ...factory(app).provide.session }
  }

  it('shares an in-flight verification and marks only its token verified', async () => {
    const { store, api, verify } = setup()
    store.setToken(tokenFor('one'))
    let resolveRequest: () => void = () => {}
    api.get.mockImplementation(() => new Promise<void>(resolve => { resolveRequest = resolve }))
    const first = verify()
    const second = verify()
    expect(api.get).toHaveBeenCalledOnce()
    expect(api.get).toHaveBeenCalledWith('/auth/me', { timeout: 10_000 })
    resolveRequest()
    expect(await first).toBe(true)
    expect(await second).toBe(true)
    expect(store.verified).toBe(true)
  })

  it('does not verify a replacement session using an older response', async () => {
    const { store, api, verify } = setup()
    store.setToken(tokenFor('old'))
    let resolveRequest: () => void = () => {}
    api.get.mockImplementation(() => new Promise<void>(resolve => { resolveRequest = resolve }))
    const pending = verify()
    store.setToken(tokenFor('new'))
    resolveRequest()
    expect(await pending).toBe(false)
    expect(store.jti).toBe('new')
    expect(store.verified).toBe(false)
  })

  it('clears a session when verification is unavailable', async () => {
    const { store, api, verify } = setup()
    store.setToken(tokenFor('one'))
    api.get.mockRejectedValue(new Error('offline'))
    expect(await verify()).toBe(false)
    expect(store.token).toBeNull()
    expect(show).toHaveBeenCalledWith('Session verification failed. Please sign in again.', 'error')
  })

  it('clears locally before a bounded logout finishes', async () => {
    const { store, api, logout } = setup()
    store.setToken(tokenFor('one'))
    let resolveRequest: () => void = () => {}
    api.post.mockImplementation(() => new Promise<void>(resolve => { resolveRequest = resolve }))
    const pending = logout()
    expect(api.post).toHaveBeenCalledWith('/auth/logout', undefined, { timeout: 10_000 })
    expect(store.token).toBeNull()
    store.setToken(tokenFor('replacement'))
    resolveRequest()
    expect(await pending).toBe(true)
    expect(store.jti).toBe('replacement')
  })
})
