// @vitest-environment jsdom
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { QueryClient } from '@tanstack/vue-query'
import { useAuthStore } from '../stores/auth'

interface TestApp {
  $pinia: Pinia
  vueApp: { use: ReturnType<typeof vi.fn> }
  payload: Record<string, unknown>
}

/**
 * Produces a token with a distinct session identifier.
 * @param jti - Session identifier.
 * @returns A compact JWT fixture.
 */
function tokenFor(jti: string): string {
  const json = JSON.stringify({ sub: 'alex', jti, roles: [], permissions: [], exp: Math.floor(Date.now() / 1000) + 60 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

describe('query plugin', () => {
  let factory: (app: TestApp) => { provide: { queryClient: QueryClient } }
  let sessionFactory: (app: {
    $pinia: Pinia
    $api: object
    vueApp: { onUnmount: (callback: () => void) => void }
    hook: () => void
  }) => unknown

  beforeAll(async () => {
    vi.stubGlobal('defineNuxtPlugin', (callback: unknown) => callback)
    const plugin = await import('./query')
    factory = plugin.default as unknown as typeof factory
    const sessionPlugin = await import('./session.client')
    sessionFactory = sessionPlugin.default as unknown as typeof sessionFactory
  })

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
  })

  it('removes private data on session replacement but retains public data', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const auth = useAuthStore(pinia)
    auth.setToken(tokenFor('old'))
    const app: TestApp = { $pinia: pinia, vueApp: { use: vi.fn() }, payload: {} }
    const { queryClient } = factory(app).provide
    await queryClient.fetchQuery({ queryKey: ['categories'], queryFn: async () => ['books'], meta: { public: true } })
    queryClient.setQueryData(['customers', 'old'], ['private'])
    auth.setToken(tokenFor('new'))
    expect(queryClient.getQueryData(['customers', 'old'])).toBeUndefined()
    expect(queryClient.getQueryData(['categories'])).toEqual(['books'])
    auth.clearToken()
    queryClient.clear()
  })

  it('clears private data only when a remote logout matches this persistent session', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const auth = useAuthStore(pinia)
    const token = tokenFor('current')
    auth.setToken(token)
    const { queryClient } = factory({ $pinia: pinia, vueApp: { use: vi.fn() }, payload: {} }).provide
    let cleanup = () => {}
    sessionFactory({
      $pinia: pinia, $api: {}, hook: () => {},
      vueApp: { onUnmount: callback => { cleanup = callback } },
    })
    await queryClient.fetchQuery({ queryKey: ['categories'], queryFn: async () => ['books'], meta: { public: true } })
    queryClient.setQueryData(['customers', 'current'], ['private'])

    window.dispatchEvent(new StorageEvent('storage', {
      key: 'nuxt-tutorial-token', oldValue: tokenFor('other'), newValue: null, storageArea: localStorage,
    }))
    expect(queryClient.getQueryData(['customers', 'current'])).toEqual(['private'])
    localStorage.removeItem('nuxt-tutorial-token')
    window.dispatchEvent(new StorageEvent('storage', {
      key: 'nuxt-tutorial-token', oldValue: token, newValue: null, storageArea: localStorage,
    }))
    expect(queryClient.getQueryData(['customers', 'current'])).toBeUndefined()
    expect(queryClient.getQueryData(['categories'])).toEqual(['books'])
    cleanup()
    queryClient.clear()
  })
})
