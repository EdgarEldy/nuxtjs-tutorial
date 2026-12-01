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

  beforeAll(async () => {
    vi.stubGlobal('defineNuxtPlugin', (callback: unknown) => callback)
    const plugin = await import('./query')
    factory = plugin.default as unknown as typeof factory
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
})
