// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount, type VueWrapper } from '@vue/test-utils'
import { fireEvent, screen, within } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { roleDirective } from '../../../../../app/directives/role'
import { useAuthStore } from '../../../../../app/stores/auth'
import { AppError } from '../../../../../app/types/api'
import OrdersIndex from './index.vue'

const orderWithCustomer = {
  id: 5, order_number: 'ORD-5', status: 'PENDING',
  customer: { id: 3, first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St' },
  product: null, quantity: 2, total_amount: 25,
  items: [{ id: 1, product_id: 7, product_name: 'Coffee', unit_price: 12.5, quantity: 2, subtotal: 25 }],
}
const orderWithoutCustomer = {
  id: 6, order_number: 'ORD-6', status: 'CANCELLED', customer: null, product: null, quantity: 1, total_amount: 10, items: [],
}
const page = { content: [orderWithCustomer, orderWithoutCustomer], page: 0, size: 10, totalElements: 2, totalPages: 1 }
const emptyPage = { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
let handler: AxiosAdapter
const requests: InternalAxiosRequestConfig[] = []
let wrapper: VueWrapper | undefined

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
 * Renders the orders list page behind a fresh Pinia store and query client, with a verified session active.
 * @param roles - Roles granted to the active session.
 * @returns The query client and auth store backing the page.
 */
function setup(roles: string[] = ['ADMIN']) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.setToken(token(roles))
  auth.verified = true
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const api = axios.create({ adapter: async (request) => { requests.push(request); return handler(request) } })
  vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: api }))
  vi.stubGlobal('definePageMeta', () => {})
  wrapper = mount(OrdersIndex, {
    attachTo: document.body,
    global: {
      plugins: [pinia, [VueQueryPlugin, { queryClient: client }], createVuetify({ components })],
      directives: { role: roleDirective },
      stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } },
    },
  })
  return { client, auth }
}

beforeEach(() => {
  requests.length = 0
  handler = async request => ({ data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { width: 1024, height: 768, offsetLeft: 0, offsetTop: 0 }))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('private orders list', () => {
  it('shows a loading state before the order list resolves', async () => {
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    handler = async (request) => { await pending; return { data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request } }
    setup()
    await screen.findByText('Loading orders')
    release?.()
    await screen.findByText('ORD-5')
  })

  it('shows an error state with a retry action when the list fails', async () => {
    handler = async () => { throw new AppError('NETWORK', 0, 'Unable to connect. Please try again.') }
    setup()
    await screen.findByText('Unable to load orders.')
    handler = async request => ({ data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request })
    await fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }))
    await screen.findByText('ORD-5')
  })

  it('shows an empty state when there are no orders', async () => {
    handler = async request => ({ data: { success: true, data: emptyPage }, status: 200, statusText: 'OK', headers: {}, config: request })
    setup()
    await screen.findByText('No orders found')
  })

  it('shows an order missing its customer as unavailable rather than crashing', async () => {
    setup()
    await screen.findByText('ORD-6')
    expect(screen.getAllByText('Customer unavailable').length).toBeGreaterThan(0)
  })

  it('shows the create action to a non-admin session, since checking out is not an admin-only action', async () => {
    setup([])
    await screen.findByText('ORD-5')
    expect(screen.getByRole('button', { name: 'Create order' })).toBeTruthy()
  })

  it('hides edit, status and delete actions for a non-admin session', async () => {
    setup([])
    await screen.findByText('ORD-5')
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for ORD-5' }))
    expect(screen.queryByText('Edit')).toBeNull()
    expect(screen.queryByText('Update status')).toBeNull()
    expect(screen.queryByText('Delete')).toBeNull()
    expect(screen.getByText('View details')).toBeTruthy()
  })

  it('shows edit, status and delete actions for an ADMIN session', async () => {
    setup(['ADMIN'])
    await screen.findByText('ORD-5')
    await fireEvent.click(screen.getByRole('button', { name: 'Actions for ORD-5' }))
    expect(screen.getByText('Edit')).toBeTruthy()
    expect(screen.getByText('Update status')).toBeTruthy()
    expect(screen.getByText('Delete')).toBeTruthy()
  })

  it('formats the total as currency and shows a status chip', async () => {
    setup()
    await screen.findByText('$25.00')
    await screen.findByText('PENDING')
    await screen.findByText('CANCELLED')
  })

  it('filters the already loaded rows by order number or customer name without changing the server total', async () => {
    setup()
    await screen.findByText('ORD-5')
    await fireEvent.update(screen.getByLabelText('Search this page'), 'Alex')
    await screen.findByText('ORD-5')
    expect(screen.queryByText('ORD-6')).toBeNull()
    expect(screen.getByText('2 orders total')).toBeTruthy()
  })

  it('filters the already loaded rows by status', async () => {
    setup()
    await screen.findByText('ORD-5')
    const status = wrapper?.findAllComponents({ name: 'VSelect' }).find(component => component.props('label') === 'Status on this page')
    await status?.vm.$emit('update:modelValue', 'CANCELLED')
    await screen.findByText('ORD-6')
    expect(screen.queryByText('ORD-5')).toBeNull()
  })

  it('keeps the order row and the confirmation open when deletion is refused with a 409', async () => {
    setup()
    await screen.findByText('ORD-5')
    handler = async (request) => {
      if (request.method === 'delete') throw new AppError('CONFLICT', 409, 'Order modified elsewhere')
      return { data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    await fireEvent.click(await screen.findByRole('button', { name: 'Actions for ORD-5' }))
    await fireEvent.click(await screen.findByText('Delete'))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Delete delete order' }))
    await within(dialog).findByText('Order modified elsewhere')
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('ORD-5')).toBeTruthy()
  })

  it('isolates the order cache per session, clearing rows after a sign-in under a different identity', async () => {
    const { auth } = setup()
    await screen.findByText('ORD-5')
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    handler = async (request) => { await pending; return { data: { success: true, data: emptyPage }, status: 200, statusText: 'OK', headers: {}, config: request } }
    const json = JSON.stringify({ sub: 'alex', jti: 'another-session', roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 })
    auth.setToken(`h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`)
    await screen.findByText('Loading orders')
    expect(screen.queryByText('ORD-5')).toBeNull()
    release?.()
    await screen.findByText('No orders found')
  })
})
