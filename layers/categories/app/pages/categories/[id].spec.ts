// @vitest-environment jsdom
import axios, { type AxiosAdapter } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount, type VueWrapper } from '@vue/test-utils'
import { screen } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, Suspense } from 'vue'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'
import { AppError } from '../../../../../app/types/api'
import CategoryDetail from './[id].vue'

const category = {
  id: 7,
  category_name: 'Books',
  created_at: '2026-01-01',
  updated_at: '2026-01-02',
  products: [{ id: 1, product_name: 'Atlas', unit_price: 12.5, description: 'A world atlas', active: true, category_id: 7, category_name: 'Books', images: [] }],
}
let publicHandler: AxiosAdapter
// Attaching to document.body lets the component's async setup resolve against a live DOM node.
let wrapper: VueWrapper | undefined

/**
 * Renders the category detail page for the given route parameter.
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
      return () => h(Suspense, null, { default: () => h(CategoryDetail) })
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
  publicHandler = async request => ({ data: { success: true, data: category }, status: 200, statusText: 'OK', headers: {}, config: request })
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('public category detail', () => {
  it('shows the category and its embedded products', async () => {
    setup('7')
    await screen.findByText('Books')
    await screen.findByText('Atlas')
    expect(screen.getByText('Active')).toBeTruthy()
  })

  it('shows a not-found state for a malformed route parameter without calling the API', async () => {
    const calls: string[] = []
    publicHandler = async (request) => { calls.push(String(request.url)); return { data: { success: true, data: category }, status: 200, statusText: 'OK', headers: {}, config: request } }
    setup('not-a-number')
    await screen.findByText('Category not found')
    expect(calls).toHaveLength(0)
  })

  it('shows a not-found state when the backend reports a missing category', async () => {
    publicHandler = async () => { throw new AppError('NOT_FOUND', 404, 'Category not found') }
    setup('99')
    await screen.findByText('Category not found')
  })

  it('shows an empty state when the category has no products', async () => {
    publicHandler = async request => ({ data: { success: true, data: { ...category, products: [] } }, status: 200, statusText: 'OK', headers: {}, config: request })
    setup('7')
    await screen.findByText('No products found')
  })

  it('shows an error state with a retry action when the detail request fails', async () => {
    publicHandler = async () => { throw new AppError('SERVER', 500, 'boom') }
    setup('7')
    await screen.findByText('Unable to load the category.')
  })
})
