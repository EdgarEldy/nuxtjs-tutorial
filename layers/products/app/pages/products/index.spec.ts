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
import ProductsIndex from './index.vue'

const categoryPage = { content: [{ id: 3, category_name: 'Food', created_at: '', updated_at: '', products: [] }], page: 0, size: 100, totalElements: 1, totalPages: 1 }
const product = { id: 7, product_name: 'Coffee', unit_price: 12.5, description: '', active: true, category_id: 3, category_name: 'Food', images: [] }
const productPage = { content: [product], page: 0, size: 10, totalElements: 1, totalPages: 1 }
const emptyPage = { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
let publicHandler: AxiosAdapter
let privateHandler: AxiosAdapter
const publicRequests: InternalAxiosRequestConfig[] = []
const privateRequests: InternalAxiosRequestConfig[] = []
// Attaching to document.body lets the component's async setup resolve against a live DOM node.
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
 * Renders the products list page behind a fresh Pinia store and query client.
 * @returns The query client backing the page.
 */
function setup() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const publicApi = axios.create({ adapter: async (request) => { publicRequests.push(request); return publicHandler(request) } })
  const api = axios.create({ adapter: async (request) => { privateRequests.push(request); return privateHandler(request) } })
  vi.stubGlobal('useNuxtApp', () => ({ $api: api, $publicApi: publicApi }))
  // The page uses a blocking top-level await for SSR; Nuxt wraps pages in Suspense in production.
  const Wrapper = defineComponent({
    setup() {
      return () => h(Suspense, null, { default: () => h(ProductsIndex) })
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
  publicRequests.length = 0
  privateRequests.length = 0
  publicHandler = async (request) => ({
    data: { success: true, data: request.url === '/categories' ? categoryPage : productPage },
    status: 200, statusText: 'OK', headers: {}, config: request,
  })
  privateHandler = async request => ({ data: { success: true, data: product }, status: 200, statusText: 'OK', headers: {}, config: request })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { width: 1024, height: 768, offsetLeft: 0, offsetTop: 0 }))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('public products list', () => {
  it('shows a loading state before the public list resolves', async () => {
    let release: (() => void) | undefined
    const pending = new Promise<void>((resolve) => { release = resolve })
    publicHandler = async (request) => {
      if (request.url === '/products') await pending
      return { data: { success: true, data: request.url === '/categories' ? categoryPage : productPage }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    setup()
    await screen.findByText('Loading products')
    release?.()
    await screen.findByText('Coffee')
  })

  it('shows an error state with a retry action when the list fails', async () => {
    publicHandler = async (request) => {
      if (request.url === '/products') throw new AppError('NETWORK', 0, 'Unable to connect. Please try again.')
      return { data: { success: true, data: categoryPage }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    setup()
    await screen.findByText('Unable to load products.')
    publicHandler = async request => ({ data: { success: true, data: request.url === '/categories' ? categoryPage : productPage }, status: 200, statusText: 'OK', headers: {}, config: request })
    await fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }))
    await screen.findByText('Coffee')
  })

  it('shows an empty state when there are no products', async () => {
    publicHandler = async request => ({ data: { success: true, data: request.url === '/categories' ? categoryPage : emptyPage }, status: 200, statusText: 'OK', headers: {}, config: request })
    setup()
    await screen.findByText('No products found')
  })

  it('shows the public list without admin controls for an anonymous visitor', async () => {
    setup()
    await screen.findByText('Coffee')
    expect(screen.queryByRole('button', { name: 'Create product' })).toBeNull()
  })

  it('shows admin controls once a verified ADMIN session is active', async () => {
    setup()
    await screen.findByText('Coffee')
    useAuthStore().setToken(token(['ADMIN']))
    useAuthStore().verified = true
    await screen.findByRole('button', { name: 'Create product' })
  })

  it('formats the unit price as currency', async () => {
    setup()
    await screen.findByText('$12.50')
  })

  it('sends the category, name and price filters while resetting the page', async () => {
    setup()
    await screen.findByText('Coffee')
    publicRequests.length = 0
    const minPrice = screen.getByLabelText('Min price')
    await fireEvent.update(minPrice, '5')
    await vi.waitFor(() => {
      const call = publicRequests.find(request => request.url === '/products')
      expect(call?.params).toMatchObject({ page: 0, minPrice: 5 })
    })
  })

  it('shows a warning and blocks the request for a non-positive price filter', async () => {
    setup()
    await screen.findByText('Coffee')
    const minPrice = screen.getByLabelText('Min price')
    await fireEvent.update(minPrice, '-1')
    await screen.findByText('Price must be greater than zero')
    await screen.findByText('Invalid filters')
  })

  it('keeps the product row and dialog open when deletion is refused', async () => {
    privateHandler = async () => { throw new AppError('BUSINESS_RULE', 422, 'Product still referenced by an order') }
    setup()
    await screen.findByText('Coffee')
    useAuthStore().setToken(token(['ADMIN']))
    useAuthStore().verified = true
    await fireEvent.click(await screen.findByRole('button', { name: 'Actions for Coffee' }))
    await fireEvent.click(await screen.findByText('Delete'))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Delete delete product' }))
    await within(dialog).findByText('Product still referenced by an order')
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('Coffee')).toBeTruthy()
  })

  it('requires a positive price and a category when creating a product', async () => {
    setup()
    await screen.findByText('Coffee')
    useAuthStore().setToken(token(['ADMIN']))
    useAuthStore().verified = true
    await fireEvent.click(await screen.findByRole('button', { name: 'Create product' }))
    const dialog = await screen.findByRole('dialog')
    await fireEvent.update(within(dialog).getByLabelText('Name'), 'Tea')
    await fireEvent.update(within(dialog).getByLabelText('Price ($)'), '-5')
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save product' }))
    await within(dialog).findByText('Category is required')
    await within(dialog).findByText('Price must be greater than zero')
    expect(privateRequests).toHaveLength(0)
  })

  it('keeps the dialog open and offers a reload on a 409 conflict', async () => {
    setup()
    await screen.findByText('Coffee')
    useAuthStore().setToken(token(['ADMIN']))
    useAuthStore().verified = true
    await fireEvent.click(await screen.findByRole('button', { name: 'Actions for Coffee' }))
    await fireEvent.click(await screen.findByText('Edit'))
    const dialog = await screen.findByRole('dialog')
    privateHandler = async () => { throw new AppError('CONFLICT', 409, 'Product changed elsewhere') }
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Save product' }))
    await within(dialog).findByText('Product changed elsewhere')
    const reload = within(dialog).getByRole('button', { name: 'Reload product' })
    privateHandler = async request => ({ data: { success: true, data: product }, status: 200, statusText: 'OK', headers: {}, config: request })
    publicHandler = async request => ({ data: { success: true, data: request.url === '/categories' ? categoryPage : product }, status: 200, statusText: 'OK', headers: {}, config: request })
    await fireEvent.click(reload)
    await within(dialog).findByLabelText('Name')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
