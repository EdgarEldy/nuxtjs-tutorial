// @vitest-environment jsdom
import axios, { type AxiosAdapter } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render, waitFor } from '@testing-library/vue'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useProduct, useProducts } from './useProducts'
import type { ProductParams } from '../types/products'

describe('public product queries', () => {
  let client: QueryClient

  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const adapter: AxiosAdapter = async request => ({
      data: {
        success: true,
        data: request.url === '/products'
          ? { content: [{ id: 7, product_name: 'Coffee', unit_price: 12.5, description: '', active: true, category_id: 3, category_name: 'Food', images: [] }], page: 0, size: 10, totalElements: 1, totalPages: 1 }
          : { id: 7, product_name: 'Coffee', unit_price: 12.5, description: '', active: true, category_id: 3, category_name: 'Food', images: [] },
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: request,
    })
    vi.stubGlobal('useNuxtApp', () => ({ $publicApi: axios.create({ adapter }), $api: axios.create({ adapter }) }))
  })

  it('marks the product list query public so SSR may dehydrate it', async () => {
    const Host = defineComponent({
      setup() {
        const params = ref<ProductParams>({ page: 0, size: 10 })
        useProducts(params)
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(client.getQueryCache().getAll()).toHaveLength(1))
    const query = client.getQueryCache().getAll()[0]
    expect(query?.meta).toEqual({ public: true })
    expect(query?.queryKey).toEqual(['products', 'list', { page: 0, size: 10 }])
  })

  it('keys the product list query by its active filters', async () => {
    const Host = defineComponent({
      setup() {
        const params = ref<ProductParams>({ page: 0, size: 10, categoryId: 3, productName: 'Coffee', minPrice: 1, maxPrice: 20 })
        useProducts(params)
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(client.getQueryCache().getAll()).toHaveLength(1))
    const query = client.getQueryCache().getAll()[0]
    expect(query?.queryKey).toEqual(['products', 'list', { page: 0, size: 10, categoryId: 3, productName: 'Coffee', minPrice: 1, maxPrice: 20 }])
  })

  it('marks the product detail query public and disables it for an invalid identifier', async () => {
    const Host = defineComponent({
      setup() {
        const id = ref<number | null>(null)
        useProduct(id)
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(client.getQueryCache().getAll()).toHaveLength(1))
    const query = client.getQueryCache().getAll()[0]
    expect(query?.meta).toEqual({ public: true })
    expect(query?.state.fetchStatus).toBe('idle')
  })
})
