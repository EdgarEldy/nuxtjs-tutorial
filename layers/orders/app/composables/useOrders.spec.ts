// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render, waitFor } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../../../app/stores/auth'
import { useOrder, useOrders } from './useOrders'
import type { OrderParams } from '../types/orders'

const orderPage = {
  content: [{
    id: 5, order_number: 'ORD-5', status: 'PENDING', customer: null, product: null,
    quantity: 2, total_amount: 25, items: [],
  }],
  page: 0, size: 10, totalElements: 1, totalPages: 1,
}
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
    return { data: { success: true, data: orderPage }, status: 200, statusText: 'OK', headers: {}, config: request }
  }
  vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter: async request => handler(request) }) }))
})

describe('private order queries', () => {
  it('stays disabled while the session is unauthenticated', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const Host = defineComponent({
      setup() {
        const params = ref<OrderParams>({ page: 0, size: 10 })
        useOrders(params)
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(requests).toHaveLength(0)
  })

  it('keys the order list by the session identifier and isolates placeholder data across sessions', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const auth = useAuthStore()
    auth.setToken(token('session-a'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const params = ref<OrderParams>({ page: 0, size: 10 })
    const Wrapper = defineComponent({
      setup() {
        const query = useOrders(params)
        return () => h('div', query.data.value ? 'loaded' : 'pending')
      },
    })
    render(Wrapper, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]?.url).toBe('/orders')
    const query = client.getQueryCache().getAll()[0]
    expect(query?.queryKey).toEqual(['orders', 'list', 'session-a', auth.sessionRevision, { page: 0, size: 10 }])

    // Replacing the session changes the cache key; the previous session's rows are never used as a placeholder.
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    handler = async (request) => {
      requests.push(request)
      await pending
      return { data: { success: true, data: { ...orderPage, content: [] } }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    auth.setToken(token('session-b'))
    await waitFor(() => expect(requests).toHaveLength(2))
    expect(client.getQueryCache().getAll().some(entry => entry.queryKey[2] === 'session-b' && entry.state.data !== undefined)).toBe(false)
    release?.()
  })

  it('disables the order detail query for an invalid identifier', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().setToken(token('session-a'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const Host = defineComponent({
      setup() {
        const id = ref<number | null>(null)
        useOrder(id)
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(client.getQueryCache().getAll()).toHaveLength(1))
    expect(client.getQueryCache().getAll()[0]?.state.fetchStatus).toBe('idle')
  })

  it('loads one order detail for a valid identifier', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().setToken(token('session-a'))
    handler = async (request) => {
      requests.push(request)
      return { data: { success: true, data: orderPage.content[0] }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const Host = defineComponent({
      setup() {
        const id = ref<number | null>(5)
        const query = useOrder(id)
        return () => h('div', query.data.value?.order_number ?? 'pending')
      },
    })
    render(Host, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]?.url).toBe('/orders/5')
  })
})
