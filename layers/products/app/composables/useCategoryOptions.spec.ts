// @vitest-environment jsdom
import axios, { type AxiosAdapter } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render, waitFor } from '@testing-library/vue'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCategoryOptions } from './useCategoryOptions'

describe('category options for the product selector', () => {
  let client: QueryClient
  const pages = [
    { content: [{ id: 1, category_name: 'Books', created_at: '', updated_at: '', products: [] }], page: 0, size: 1, totalElements: 3, totalPages: 3 },
    { content: [{ id: 2, category_name: 'Food', created_at: '', updated_at: '', products: [] }], page: 1, size: 1, totalElements: 3, totalPages: 3 },
    { content: [{ id: 3, category_name: 'Toys', created_at: '', updated_at: '', products: [] }], page: 2, size: 1, totalElements: 3, totalPages: 3 },
  ]

  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const adapter: AxiosAdapter = async (request) => {
      const page = Number((request.params as Record<string, unknown> | undefined)?.page ?? 0)
      return { data: { success: true, data: pages[page] }, status: 200, statusText: 'OK', headers: {}, config: request }
    }
    vi.stubGlobal('useNuxtApp', () => ({ $publicApi: axios.create({ adapter }), $api: axios.create({ adapter }) }))
  })

  it('combines every category page into one list instead of truncating at the first page', async () => {
    let result: ReturnType<typeof useCategoryOptions> | undefined
    const Host = defineComponent({
      setup() {
        result = useCategoryOptions()
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(result?.isSuccess.value).toBe(true))
    expect(result?.data.value?.content.map(category => category.category_name)).toEqual(['Books', 'Food', 'Toys'])
  })

  it('marks the combined query public so SSR may dehydrate it', async () => {
    const Host = defineComponent({
      setup() {
        useCategoryOptions()
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(client.getQueryCache().getAll()).toHaveLength(1))
    expect(client.getQueryCache().getAll()[0]?.meta).toEqual({ public: true })
  })
})
