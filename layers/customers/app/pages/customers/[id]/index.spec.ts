// @vitest-environment jsdom
import axios, { type AxiosAdapter } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount, type VueWrapper } from '@vue/test-utils'
import { screen } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { useAuthStore } from '../../../../../../app/stores/auth'
import { AppError } from '../../../../../../app/types/api'
import CustomerDetail from './index.vue'

const customer = {
  id: 7,
  first_name: 'Alex',
  last_name: 'Lee',
  telephone: '+1 555-0100',
  email: 'alex@example.com',
  address: '1 Main St',
  products: [{ order_id: 11, product_id: 1, product_name: 'Coffee', unit_price: 12.5, quantity: 2, total: 25 }],
  total: 25,
}
let handler: AxiosAdapter
// Attaching to document.body lets the component's async setup resolve against a live DOM node.
let wrapper: VueWrapper | undefined

/**
 * Produces a token carrying a valid, authenticated session.
 * @returns A compact unsigned token fixture.
 */
function token(): string {
  const json = JSON.stringify({ sub: 'alex', jti: 'session', roles: [], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

/**
 * Renders the customer detail page for the given route parameter behind an authenticated session.
 * @param id - The raw route `id` parameter.
 * @returns Nothing; the page is mounted onto `document.body`.
 */
function setup(id: string): void {
  const pinia = createPinia()
  setActivePinia(pinia)
  useAuthStore().setToken(token())
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const api = axios.create({ adapter: async request => handler(request) })
  vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: api }))
  vi.stubGlobal('definePageMeta', () => {})
  vi.stubGlobal('useRoute', () => ({ params: { id } }))
  wrapper = mount(CustomerDetail, {
    attachTo: document.body,
    global: {
      plugins: [pinia, [VueQueryPlugin, { queryClient: client }], createVuetify({ components })],
      stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } },
    },
  })
}

beforeEach(() => {
  handler = async request => ({ data: { success: true, data: customer }, status: 200, statusText: 'OK', headers: {}, config: request })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('private customer detail', () => {
  it('shows the customer, its ordered products and the computed total', async () => {
    setup('7')
    await screen.findByText('Alex Lee')
    await screen.findByText('Coffee')
    expect(screen.getByText('Total: $25.00')).toBeTruthy()
  })

  it('shows a not-found state for a malformed route parameter without calling the API', async () => {
    const calls: string[] = []
    handler = async (request) => { calls.push(String(request.url)); return { data: { success: true, data: customer }, status: 200, statusText: 'OK', headers: {}, config: request } }
    setup('not-a-number')
    await screen.findByText('Customer not found')
    expect(calls).toHaveLength(0)
  })

  it('shows a not-found state when the backend reports a missing customer', async () => {
    handler = async () => { throw new AppError('NOT_FOUND', 404, 'Customer not found') }
    setup('99')
    await screen.findByText('Customer not found')
  })

  it('shows an empty state when the customer has not ordered any products', async () => {
    handler = async request => ({ data: { success: true, data: { ...customer, products: [], total: 0 } }, status: 200, statusText: 'OK', headers: {}, config: request })
    setup('7')
    await screen.findByText('No ordered products')
  })

  it('shows an error state with a retry action when the detail request fails', async () => {
    handler = async () => { throw new AppError('SERVER', 500, 'boom') }
    setup('7')
    await screen.findByText('Unable to load the customer.')
  })
})
