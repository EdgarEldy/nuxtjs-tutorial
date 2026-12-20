// @vitest-environment jsdom
import { AxiosError, type AxiosAdapter, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../stores/auth'

interface TestApp {
  $pinia: Pinia
  runWithContext: <T>(callback: () => T) => T
}

interface SessionTestApp extends TestApp {
  $api: AxiosInstance
  hook: ReturnType<typeof vi.fn>
  vueApp: { onUnmount: (callback: () => void) => void }
}

/**
 * Produces a valid token fixture for session-race tests.
 * @param jti - Session identifier.
 * @returns A compact JWT fixture.
 */
function tokenFor(jti: string): string {
  const json = JSON.stringify({ sub: 'alex', jti, roles: [], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

/**
 * Constructs a rejected HTTP response with the request that was actually dispatched.
 * @param request - Axios request configuration.
 * @returns An Axios 401 error.
 */
function unauthorized(request: InternalAxiosRequestConfig): AxiosError {
  return new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', request, undefined, {
    status: 401, statusText: 'Unauthorized', headers: {}, config: request, data: {},
  })
}

describe('Nuxt Axios clients', () => {
  let factory: (app: TestApp) => { provide: { api: AxiosInstance; publicApi: AxiosInstance } }
  let sessionFactory: (app: SessionTestApp) => { provide: { session: { verify: () => Promise<boolean>; logout: () => Promise<boolean> } } }
  const navigate = vi.fn()
  const show = vi.fn()
  let cleanups: Array<() => void> = []
  let route: { path: string; fullPath: string; query: Record<string, string> }

  beforeAll(async () => {
    vi.stubGlobal('defineNuxtPlugin', (callback: unknown) => callback)
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { apiBaseUrl: '/api/v1' }, apiBaseUrl: 'http://localhost:8080/api/v1' }))
    vi.stubGlobal('useRouter', () => ({ currentRoute: { value: route } }))
    vi.stubGlobal('navigateTo', navigate)
    vi.stubGlobal('useSnackbar', () => ({ show }))
    const plugin = await import('./axios')
    factory = plugin.default as unknown as typeof factory
    const sessionPlugin = await import('./session.client')
    sessionFactory = sessionPlugin.default as unknown as typeof sessionFactory
  })

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    navigate.mockReset()
    show.mockReset()
    cleanups = []
    route = { path: '/orders', fullPath: '/orders?page=2', query: {} }
  })

  afterEach(() => {
    cleanups.forEach(cleanup => cleanup())
    useAuthStore().clearToken()
  })

  /**
   * Builds request-local clients with a test Pinia instance.
   * @returns The store and both Axios clients.
   */
  function clients() {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useAuthStore(pinia)
    const app: TestApp = { $pinia: pinia, runWithContext: callback => callback() }
    return { pinia, store, ...factory(app).provide }
  }

  it('sends Bearer only on the authenticated client and removes empty filters', async () => {
    const { store, api, publicApi } = clients()
    const token = tokenFor('first')
    store.setToken(token)
    const requests: InternalAxiosRequestConfig[] = []
    const adapter: AxiosAdapter = async (request) => {
      requests.push(request)
      return { data: {}, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    await api.get('/protected', { adapter, params: { empty: '', missing: null, absent: undefined, page: 0, active: false } })
    await publicApi.get('/catalog', { adapter, headers: { Authorization: 'Bearer forbidden' } })
    expect(requests[0]?.headers.get('Authorization')).toBe(`Bearer ${token}`)
    expect(requests[0]?.params).toEqual({ page: 0, active: false })
    expect(requests[1]?.headers.get('Authorization')).toBeUndefined()
  })

  it('keeps the active session on a public login 401', async () => {
    const { store, publicApi } = clients()
    const token = tokenFor('first')
    store.setToken(token)
    const adapter: AxiosAdapter = async request => { throw unauthorized(request) }
    await expect(publicApi.post('/auth/login', {}, { adapter })).rejects.toMatchObject({ kind: 'UNAUTHENTICATED' })
    expect(store.token).toBe(token)
    expect(navigate).not.toHaveBeenCalled()
  })

  it('clears only the session that sent a rejected request', async () => {
    const { store, api } = clients()
    store.setToken(tokenFor('first'))
    let rejectResponse: (reason: unknown) => void = () => {}
    let dispatched: InternalAxiosRequestConfig | undefined
    const adapter: AxiosAdapter = request => {
      dispatched = request
      return new Promise((_, reject) => { rejectResponse = reject })
    }
    const pending = api.get('/protected', { adapter }).catch(error => error)
    expect(dispatched).toBeDefined()
    const replacement = tokenFor('replacement')
    store.setToken(replacement)
    if (dispatched) rejectResponse(unauthorized(dispatched))
    expect(await pending).toMatchObject({ kind: 'UNAUTHENTICATED' })
    expect(store.token).toBe(replacement)
    expect(navigate).not.toHaveBeenCalled()
  })

  it('redirects with a local return URL when the current session is rejected', async () => {
    const { store, api } = clients()
    store.setToken(tokenFor('first'))
    const adapter: AxiosAdapter = async request => { throw unauthorized(request) }
    await expect(api.get('/protected', { adapter })).rejects.toMatchObject({ kind: 'UNAUTHENTICATED' })
    expect(store.token).toBeNull()
    expect(navigate).toHaveBeenCalledWith('/login?returnUrl=%2Forders%3Fpage%3D2')
  })

  it('preserves the original destination when verification fails on login', async () => {
    route = { path: '/login', fullPath: '/login?returnUrl=%2Fprofile%3Ftab%3Ddetails', query: { returnUrl: '/profile?tab=details' } }
    const { store, api } = clients()
    store.setToken(tokenFor('first'))
    const adapter: AxiosAdapter = async request => { throw unauthorized(request) }
    await expect(api.get('/auth/me', { adapter })).rejects.toMatchObject({ kind: 'UNAUTHENTICATED' })
    expect(store.token).toBeNull()
    expect(navigate).toHaveBeenCalledWith('/login?returnUrl=%2Fprofile%3Ftab%3Ddetails')
  })

  it('notifies once when the verification 401 clears the current session', async () => {
    const { pinia, store, api } = clients()
    store.setToken(tokenFor('current'))
    api.defaults.adapter = async request => { throw unauthorized(request) }
    const app: SessionTestApp = {
      $pinia: pinia, $api: api, hook: vi.fn(), runWithContext: callback => callback(),
      vueApp: { onUnmount: callback => cleanups.push(callback) },
    }
    const { verify } = sessionFactory(app).provide.session
    expect(await verify()).toBe(false)
    expect(store.token).toBeNull()
    expect(show).toHaveBeenCalledOnce()
    expect(show).toHaveBeenCalledWith('Session verification failed. Please sign in again.', 'error')
    expect(navigate).toHaveBeenCalledOnce()
  })

  it.each(['replacement', 'same-token', 'logout'] as const)(
    'does not notify or clear a session after %s while verification is pending',
    async (change) => {
      const { pinia, store, api } = clients()
      const initial = tokenFor('current')
      store.setToken(initial)
      let rejectResponse: (reason: unknown) => void = () => {}
      let dispatched: InternalAxiosRequestConfig | undefined
      api.defaults.adapter = request => {
        if (request.url === '/auth/logout') {
          return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config: request })
        }
        dispatched = request
        return new Promise((_, reject) => { rejectResponse = reject })
      }
      const app: SessionTestApp = {
        $pinia: pinia, $api: api, hook: vi.fn(), runWithContext: callback => callback(),
        vueApp: { onUnmount: callback => cleanups.push(callback) },
      }
      const { verify, logout } = sessionFactory(app).provide.session
      const pending = verify()
      if (!dispatched) throw new Error('Verification request was not dispatched')
      const replacement = change === 'same-token' ? initial : tokenFor('replacement')
      if (change === 'logout') await logout()
      else store.setToken(replacement)
      rejectResponse(unauthorized(dispatched))
      expect(await pending).toBe(false)
      expect(store.token).toBe(change === 'logout' ? null : replacement)
      expect(show).not.toHaveBeenCalled()
      expect(navigate).not.toHaveBeenCalled()
    },
  )
})
