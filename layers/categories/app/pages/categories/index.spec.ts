// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount, type VueWrapper } from '@vue/test-utils'
import { fireEvent, screen, within } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, Suspense } from 'vue'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { roleDirective } from '../../../../../app/directives/role'
import { useAuthStore } from '../../../../../app/stores/auth'
import { AppError } from '../../../../../app/types/api'
import CategoriesIndex from './index.vue'

const page = { content: [{ id: 3, category_name: 'Books', created_at: '2026-01-01', updated_at: '2026-01-01', products: [] }], page: 0, size: 10, totalElements: 1, totalPages: 1 }
const emptyPage = { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
let publicHandler: AxiosAdapter
let privateHandler: AxiosAdapter
const privateRequests: InternalAxiosRequestConfig[] = []
// Attaching to document.body lets the component's async setup resolve against a live DOM node,
// which a detached testing-library container cannot survive (see @testing-library/vue's render()).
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
 * Renders the categories list page behind a fresh Pinia store and query client.
 * @returns The query client backing the page.
 */
function setup() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const publicApi = axios.create({ adapter: async request => publicHandler(request) })
  const api = axios.create({ adapter: async (request) => { privateRequests.push(request); return privateHandler(request) } })
  vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: publicApi }))
  // The page uses a blocking top-level await for SSR; Nuxt wraps pages in Suspense in production.
  const Wrapper = defineComponent({
    setup() {
      return () => h(Suspense, null, { default: () => h(CategoriesIndex) })
    },
  })
  wrapper = mount(Wrapper, {
    attachTo: document.body,
    global: {
      plugins: [pinia, [VueQueryPlugin, { queryClient: client }], createVuetify({ components })],
      directives: { role: roleDirective },
      stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }, ClientOnly: { template: '<div><slot /></div>' } },
    },
  })
  return { client }
}

beforeEach(() => {
  privateRequests.length = 0
  publicHandler = async request => ({ data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request })
  privateHandler = async request => ({ data: { success: true, data: {} }, status: 200, statusText: 'OK', headers: {}, config: request })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { width: 1024, height: 768, offsetLeft: 0, offsetTop: 0 }))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('public categories list', () => {
  it('shows a loading state before the public list resolves', async () => {
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    publicHandler = async (request) => { await pending; return { data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request } }
    setup()
    await screen.findByText('Loading categories')
    release?.()
    await screen.findByText('Books')
  })

  it('shows an error state with a retry action when the list fails', async () => {
    publicHandler = async () => { throw new AppError('NETWORK', 0, 'Unable to connect. Please try again.') }
    setup()
    await screen.findByText('Unable to load categories.')
    publicHandler = async request => ({ data: { success: true, data: page }, status: 200, statusText: 'OK', headers: {}, config: request })
    await fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }))
    await screen.findByText('Books')
  })

  it('shows an empty state when there are no categories', async () => {
    publicHandler = async request => ({ data: { success: true, data: emptyPage }, status: 200, statusText: 'OK', headers: {}, config: request })
    setup()
    await screen.findByText('No categories found')
  })

  it('shows the public list without admin controls for an anonymous visitor', async () => {
    setup()
    await screen.findByText('Books')
    expect(screen.queryByRole('button', { name: 'Create category' })).toBeNull()
  })

  it('shows admin controls once a verified ADMIN session is active', async () => {
    setup()
    await screen.findByText('Books')
    useAuthStore().setToken(token(['ADMIN']))
    useAuthStore().verified = true
    await screen.findByRole('button', { name: 'Create category' })
  })

  it('validates the category name before submitting a new category', async () => {
    setup()
    await screen.findByText('Books')
    useAuthStore().setToken(token(['ADMIN']))
    useAuthStore().verified = true
    await fireEvent.click(await screen.findByRole('button', { name: 'Create category' }))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.update(within(dialog).getByLabelText('Name'), 'A')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save category' }))
    await within(dialog).findByText('Enter at least 2 characters')
    expect(privateRequests).toHaveLength(0)
  })

  it('keeps the category row and the confirmation open when deletion is refused with a 422', async () => {
    privateHandler = async () => { throw new AppError('BUSINESS_RULE', 422, 'Category still has products') }
    setup()
    await screen.findByText('Books')
    useAuthStore().setToken(token(['ADMIN']))
    useAuthStore().verified = true
    await fireEvent.click(await screen.findByRole('button', { name: 'Actions for Books' }))
    await fireEvent.click(await screen.findByText('Delete'))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Delete delete category' }))
    await within(dialog).findByText('Category still has products')
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('Books')).toBeTruthy()
  })
})
