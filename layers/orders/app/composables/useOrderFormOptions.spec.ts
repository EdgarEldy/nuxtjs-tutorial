// @vitest-environment jsdom
import axios, { type AxiosAdapter } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render, waitFor } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../../../app/stores/auth'
import { useOrderFormOptions } from './useOrderFormOptions'

const productPages = [
  { content: [{ id: 1, product_name: 'Coffee', unit_price: 12.5, description: '', active: true, category_id: 1, category_name: 'Food', images: [] }], page: 0, size: 1, totalElements: 2, totalPages: 2 },
  { content: [{ id: 2, product_name: 'Tea', unit_price: 8, description: '', active: true, category_id: 1, category_name: 'Food', images: [] }], page: 1, size: 1, totalElements: 2, totalPages: 2 },
]
const customerPages = [
  { content: [{ id: 3, first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St', products: [], total: 0 }], page: 0, size: 1, totalElements: 2, totalPages: 2 },
  { content: [{ id: 4, first_name: 'Sam', last_name: 'Doe', telephone: '+1 555-0199', email: 'sam@example.com', address: '2 Main St', products: [], total: 0 }], page: 1, size: 1, totalElements: 2, totalPages: 2 },
]
let customerRequests = 0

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
  customerRequests = 0
  const publicAdapter: AxiosAdapter = async (request) => {
    const page = Number((request.params as Record<string, unknown> | undefined)?.page ?? 0)
    return { data: { success: true, data: productPages[page] }, status: 200, statusText: 'OK', headers: {}, config: request }
  }
  const privateAdapter: AxiosAdapter = async (request) => {
    customerRequests++
    const page = Number((request.params as Record<string, unknown> | undefined)?.page ?? 0)
    return { data: { success: true, data: customerPages[page] }, status: 200, statusText: 'OK', headers: {}, config: request }
  }
  vi.stubGlobal('useNuxtApp', () => ({
    $api: axios.create({ adapter: privateAdapter }),
    $publicApi: axios.create({ adapter: publicAdapter }),
  }))
})

describe('order form selector options', () => {
  it('loads every product page once the dialog opens, without needing a session', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    let result: ReturnType<typeof useOrderFormOptions> | undefined
    const Host = defineComponent({
      setup() {
        result = useOrderFormOptions(ref(true), ref(false))
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(result?.products.isSuccess.value).toBe(true))
    expect(result?.products.data.value?.map(product => product.product_name)).toEqual(['Coffee', 'Tea'])
    expect(customerRequests).toBe(0)
  })

  it('loads every customer page only while editing an existing order', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().setToken(token('session-a'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    let result: ReturnType<typeof useOrderFormOptions> | undefined
    const Host = defineComponent({
      setup() {
        result = useOrderFormOptions(ref(true), ref(true))
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(result?.customers.isSuccess.value).toBe(true))
    expect(result?.customers.data.value?.map(customer => customer.first_name)).toEqual(['Alex', 'Sam'])
  })

  it('does not load customers outside edit mode', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().setToken(token('session-a'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const Host = defineComponent({
      setup() {
        useOrderFormOptions(ref(true), ref(false))
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] } })
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(customerRequests).toBe(0)
  })
})
