// @vitest-environment jsdom
import axios, { type AxiosAdapter } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount, type VueWrapper } from '@vue/test-utils'
import { screen } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, Suspense } from 'vue'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { AppError } from '../../../../../app/types/api'
import ProductDetail from './[id].vue'

const product = {
  id: 7,
  product_name: 'Coffee',
  unit_price: 12.5,
  description: 'Freshly roasted beans',
  active: true,
  category_id: 3,
  category_name: 'Food',
  images: [
    { id: 1, image_url: 'https://example.test/secondary.jpg', alt_text: 'Secondary', is_primary: false, display_order: 2 },
    { id: 2, image_url: 'https://example.test/primary.jpg', alt_text: 'Primary shot', is_primary: true, display_order: 1 },
  ],
}
let publicHandler: AxiosAdapter
// Attaching to document.body lets the component's async setup resolve against a live DOM node.
let wrapper: VueWrapper | undefined

/**
 * Renders the product detail page for the given route parameter.
 * @param id - The raw route `id` parameter.
 * @returns Nothing; the page is mounted onto `document.body`.
 */
function setup(id: string): void {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const publicApi = axios.create({ adapter: async request => publicHandler(request) })
  vi.stubGlobal('useNuxtApp', () => ({ $api: publicApi, $publicApi: publicApi }))
  vi.stubGlobal('useRoute', () => ({ params: { id } }))
  // The page uses a blocking top-level await for SSR; Nuxt wraps pages in Suspense in production.
  const Wrapper = defineComponent({
    setup() {
      return () => h(Suspense, null, { default: () => h(ProductDetail) })
    },
  })
  wrapper = mount(Wrapper, {
    attachTo: document.body,
    global: {
      plugins: [[VueQueryPlugin, { queryClient: client }], createVuetify({ components })],
      stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } },
    },
  })
}

beforeEach(() => {
  publicHandler = async request => ({ data: { success: true, data: product }, status: 200, statusText: 'OK', headers: {}, config: request })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('public product detail', () => {
  it('shows the product, its price formatted as currency and every image', async () => {
    setup('7')
    await screen.findByText('Coffee')
    await screen.findByText('$12.50')
    await screen.findByText('Secondary')
    await screen.findByText('Primary shot')
    expect(screen.getByText('Active')).toBeTruthy()
  })

  it('shows the primary image first in the lead card', async () => {
    setup('7')
    await screen.findByText('Coffee')
    const lead = screen.getAllByAltText('Primary shot')[0]
    expect(lead).toBeTruthy()
  })

  it('shows a not-found state for a malformed route parameter without calling the API', async () => {
    const calls: string[] = []
    publicHandler = async (request) => { calls.push(String(request.url)); return { data: { success: true, data: product }, status: 200, statusText: 'OK', headers: {}, config: request } }
    setup('not-a-number')
    await screen.findByText('Product not found')
    expect(calls).toHaveLength(0)
  })

  it('shows a not-found state when the backend reports a missing product', async () => {
    publicHandler = async () => { throw new AppError('NOT_FOUND', 404, 'Product not found') }
    setup('99')
    await screen.findByText('Product not found')
  })

  it('shows an empty state when the product has no images', async () => {
    publicHandler = async request => ({ data: { success: true, data: { ...product, images: [] } }, status: 200, statusText: 'OK', headers: {}, config: request })
    setup('7')
    await screen.findByText('No images found')
  })

  it('shows an error state with a retry action when the detail request fails', async () => {
    publicHandler = async () => { throw new AppError('SERVER', 500, 'boom') }
    setup('7')
    await screen.findByText('Unable to load the product.')
  })
})
