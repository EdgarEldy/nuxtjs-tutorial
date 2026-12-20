// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render, waitFor } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../../../app/stores/auth'
import { useCart } from './useCart'

const cart = { id: 1, items: [{ id: 9, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 2, subtotal: 25 }], total: 25 }
let handler: AxiosAdapter
const requests: InternalAxiosRequestConfig[] = []

/**
 * Produces a token carrying the given session identifier.
 * @param jti - Session identifier to embed in the fixture.
 * @returns A compact unsigned token.
 */
function token(jti: string): string {
  const payload = JSON.stringify({ sub: 'alex', jti, roles: [], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 })
  return `h.${btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

beforeEach(() => {
  requests.length = 0
  handler = async (request) => {
    requests.push(request)
    return { data: { success: true, data: cart }, status: 200, statusText: 'OK', headers: {}, config: request }
  }
  vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter: async request => handler(request) }) }))
})

describe('private cart query', () => {
  it('stays disabled while the dialog does not need the cart', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().setToken(token('session-a'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const Host = defineComponent({
      setup() {
        const active = ref(false)
        useCart(active)
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(requests).toHaveLength(0)
  })

  it('stays disabled while the session is unauthenticated', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const Host = defineComponent({
      setup() {
        const active: Ref<boolean> = ref(true)
        useCart(active)
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(requests).toHaveLength(0)
  })

  it('loads the cart once active and authenticated, keyed by the session identifier', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const auth = useAuthStore()
    auth.setToken(token('session-a'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const active = ref(true)
    const Wrapper = defineComponent({
      setup() {
        const query = useCart(active)
        return () => h('div', query.data.value ? 'loaded' : 'pending')
      },
    })
    render(Wrapper, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]?.url).toBe('/cart')
    const query = client.getQueryCache().getAll()[0]
    expect(query?.queryKey).toEqual(['cart', 'session-a', auth.sessionRevision])

    // Replacing the session changes the cache key; the previous session's cart is never used as a placeholder.
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    handler = async (request) => {
      requests.push(request)
      await pending
      return { data: { success: true, data: { ...cart, items: [] } }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    auth.setToken(token('session-b'))
    await waitFor(() => expect(requests).toHaveLength(2))
    expect(client.getQueryCache().getAll().some(entry => entry.queryKey[1] === 'session-b' && entry.state.data !== undefined)).toBe(false)
    release?.()
  })
})
