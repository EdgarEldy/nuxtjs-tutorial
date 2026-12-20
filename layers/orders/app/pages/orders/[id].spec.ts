// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount, type VueWrapper } from '@vue/test-utils'
import { fireEvent, screen } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { roleDirective } from '../../../../../app/directives/role'
import { useAuthStore } from '../../../../../app/stores/auth'
import { AppError } from '../../../../../app/types/api'
import OrderDetail from './[id].vue'

const order = {
  id: 5, order_number: 'ORD-5', status: 'CONFIRMED',
  customer: { id: 3, first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St' },
  product: null, quantity: 2, total_amount: 25,
  items: [{ id: 1, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 2, subtotal: 25 }],
}
const orderWithoutCustomer = {
  id: 6, order_number: 'ORD-6', status: 'PENDING', customer: null, product: null, quantity: 1, total_amount: 10, items: [],
}
let handler: AxiosAdapter
const requests: InternalAxiosRequestConfig[] = []
let wrapper: VueWrapper | undefined
let currentId = '5'

/**
 * Produces a token carrying the given roles.
 * @param roles - Roles to embed in the fixture.
 * @returns A compact unsigned token.
 */
function token(roles: string[]): string {
  const json = JSON.stringify({ sub: 'alex', jti: 'session', roles, permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

/**
 * Renders the order detail page behind a fresh Pinia store and query client, with a verified session active.
 * @param roles - Roles granted to the active session.
 * @returns The mounted wrapper.
 */
function setup(roles: string[] = ['ADMIN']) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.setToken(token(roles))
  auth.verified = true
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const api = axios.create({ adapter: async (request) => { requests.push(request); return handler(request) } })
  vi.stubGlobal('useNuxtApp', () => ({ $api: api }))
  vi.stubGlobal('definePageMeta', () => {})
  wrapper = mount(OrderDetail, {
    attachTo: document.body,
    global: {
      plugins: [pinia, [VueQueryPlugin, { queryClient: client }], createVuetify({ components })],
      directives: { role: roleDirective },
      stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } },
    },
  })
  return wrapper
}

beforeEach(() => {
  requests.length = 0
  currentId = '5'
  handler = async request => ({ data: { success: true, data: order }, status: 200, statusText: 'OK', headers: {}, config: request })
  vi.stubGlobal('useRoute', () => ({ params: { id: currentId } }))
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { width: 1024, height: 768, offsetLeft: 0, offsetTop: 0 }))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('private order detail', () => {
  it('shows a not-found state for a malformed identifier', async () => {
    currentId = 'not-a-number'
    setup()
    await screen.findByText('Order not found')
    expect(requests).toHaveLength(0)
  })

  it('shows a loading state before the order resolves', async () => {
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    handler = async (request) => { await pending; return { data: { success: true, data: order }, status: 200, statusText: 'OK', headers: {}, config: request } }
    setup()
    await screen.findByText('Loading order')
    release?.()
    await screen.findByText('Order ORD-5')
  })

  it('shows a not-found state when the backend reports a missing order', async () => {
    handler = async () => { throw new AppError('NOT_FOUND', 404, 'Order not found') }
    setup()
    await screen.findByText('Order not found')
  })

  it('shows an error state with a retry action when the detail request fails', async () => {
    handler = async () => { throw new AppError('NETWORK', 0, 'Unable to connect. Please try again.') }
    setup()
    await screen.findByText('Unable to load this order.')
    handler = async request => ({ data: { success: true, data: order }, status: 200, statusText: 'OK', headers: {}, config: request })
    await fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }))
    await screen.findByText('Order ORD-5')
  })

  it('renders the customer, items and the server-computed total', async () => {
    setup()
    await screen.findByText('Order ORD-5')
    await screen.findByText('Alex Lee')
    await screen.findByText('Coffee')
    expect(screen.getAllByText('$25.00').length).toBeGreaterThan(0)
  })

  it('shows a missing customer as unavailable rather than crashing', async () => {
    handler = async request => ({ data: { success: true, data: orderWithoutCustomer }, status: 200, statusText: 'OK', headers: {}, config: request })
    currentId = '6'
    setup()
    await screen.findByText('Order ORD-6')
    await screen.findByText('Customer unavailable.')
  })

  it('hides the update status action for a non-admin session', async () => {
    setup([])
    await screen.findByText('Order ORD-5')
    expect(screen.queryByRole('button', { name: 'Update order status' })).toBeNull()
  })

  it('opens the status dialog for an ADMIN session', async () => {
    setup(['ADMIN'])
    await screen.findByText('Order ORD-5')
    await fireEvent.click(screen.getByRole('button', { name: 'Update order status' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
