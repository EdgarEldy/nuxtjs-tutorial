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
import CustomersIndex from './index.vue'

const customer = { id: 3, first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St', products: [], total: 42.5 }
const page = { content: [customer], page: 0, size: 10, totalElements: 1, totalPages: 1 }
const emptyPage = { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
let handler: AxiosAdapter
const requests: InternalAxiosRequestConfig[] = []
// Attaching to document.body lets the component's async setup resolve against a live DOM node.
let wrapper: VueWrapper | undefined

/**
 * Produces a token carrying the given roles.
 * @param roles - Roles to embed in the fixture.
 * @param jti - Session identifier to embed in the fixture.
 * @returns A compact unsigned token.
 */
function token(roles: string[], jti = 'session'): string {
  const json = JSON.stringify({ sub: 'alex', jti, roles, permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 })
  return `h.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

/**
 * Renders the customers list page behind a fresh Pinia store and query client, with a verified session active.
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
  wrapper = mount(CustomersIndex, {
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

describe('private customers list', () => {
  it('shows a loading state before the customer list resolves', async () => {
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    handler = async (request) => { await pending; return { data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request } }
    setup()
    await screen.findByText('Loading customers')
    release?.()
    await screen.findByText('Alex Lee')
  })

  it('shows an error state with a retry action when the list fails', async () => {
    handler = async () => { throw new AppError('NETWORK', 0, 'Unable to connect. Please try again.') }
    setup()
    await screen.findByText('Unable to load customers.')
    handler = async request => ({ data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request })
    await fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }))
    await screen.findByText('Alex Lee')
  })

  it('shows an empty state when there are no customers', async () => {
    handler = async request => ({ data: { success: true, data: emptyPage }, status: 200, statusText: 'OK', headers: {}, config: request })
    setup()
    await screen.findByText('No customers found')
  })

  it('hides admin controls for a non-admin session', async () => {
    setup([])
    await screen.findByText('Alex Lee')
    expect(screen.queryByRole('button', { name: 'Create customer' })).toBeNull()
  })

  it('shows admin controls for an ADMIN session and formats the spent total as currency', async () => {
    setup(['ADMIN'])
    await screen.findByText('Alex Lee')
    await screen.findByRole('button', { name: 'Create customer' })
    await screen.findByText('$42.50')
  })

  it('debounces the name search and resets to the first page', async () => {
    setup()
    await screen.findByText('Alex Lee')
    requests.length = 0
    await fireEvent.update(screen.getByLabelText('Search customers by name'), 'Lee')
    await vi.waitFor(() => {
      const call = requests.find(request => request.url === '/customers')
      expect(call?.params).toMatchObject({ page: 0, search: 'Lee' })
    }, { timeout: 1000 })
  })

  it('validates the required fields before submitting a new customer', async () => {
    setup()
    await screen.findByText('Alex Lee')
    await fireEvent.click(await screen.findByRole('button', { name: 'Create customer' }))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.update(within(dialog).getByLabelText('Phone'), '12')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save customer' }))
    await within(dialog).findByText('First name is required')
    await within(dialog).findByText('Enter a valid telephone number')
    expect(requests.some(request => request.method === 'post')).toBe(false)
  })

  it('keeps the dialog open and shows the field error on a duplicate-email 422', async () => {
    setup()
    await screen.findByText('Alex Lee')
    handler = async (request) => {
      if (request.method === 'post') throw new AppError('BUSINESS_RULE', 422, 'Email already used', { email: 'Unavailable' })
      return { data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    await fireEvent.click(await screen.findByRole('button', { name: 'Create customer' }))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.update(within(dialog).getByLabelText('First name'), 'Sam')
    await fireEvent.update(within(dialog).getByLabelText('Last name'), 'Lee')
    await fireEvent.update(within(dialog).getByLabelText('Email'), 'alex@example.com')
    await fireEvent.update(within(dialog).getByLabelText('Phone'), '+1 555-0100')
    await fireEvent.update(within(dialog).getByLabelText('Address'), '1 Main St')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save customer' }))
    await within(dialog).findByText('Email already used')
    await within(dialog).findByText('Unavailable')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('keeps the customer row and the confirmation open when deletion is refused with a 422', async () => {
    setup()
    await screen.findByText('Alex Lee')
    handler = async (request) => {
      if (request.method === 'delete') throw new AppError('BUSINESS_RULE', 422, 'Customer still has orders')
      return { data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    await fireEvent.click(await screen.findByRole('button', { name: 'Actions for Alex Lee' }))
    await fireEvent.click(await screen.findByText('Delete'))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Delete delete customer' }))
    await within(dialog).findByText('Customer still has orders')
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('Alex Lee')).toBeTruthy()
  })

  it('isolates the customer cache per session, clearing rows after a sign-in under a different identity', async () => {
    const { auth } = setup()
    await screen.findByText('Alex Lee')
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    handler = async (request) => { await pending; return { data: { success: true, data: emptyPage }, status: 200, statusText: 'OK', headers: {}, config: request } }
    auth.setToken(token(['ADMIN'], 'another-session'))
    await screen.findByText('Loading customers')
    expect(screen.queryByText('Alex Lee')).toBeNull()
    release?.()
    await screen.findByText('No customers found')
  })
})
