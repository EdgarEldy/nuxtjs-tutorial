// @vitest-environment jsdom
import axios, { type AxiosAdapter } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render, waitFor } from '@testing-library/vue'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCategories, useCategory } from './useCategories'
import type { CategoryParams } from '../types/categories'

describe('public category queries', () => {
  let client: QueryClient

  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const adapter: AxiosAdapter = async request => ({
      data: {
        success: true,
        data: request.url === '/categories'
          ? { content: [{ id: 3, category_name: 'Books', created_at: '', updated_at: '', products: [] }], page: 0, size: 10, totalElements: 1, totalPages: 1 }
          : { id: 3, category_name: 'Books', created_at: '', updated_at: '', products: [] },
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: request,
    })
    vi.stubGlobal('useNuxtApp', () => ({ $publicApi: axios.create({ adapter }), $api: axios.create({ adapter }) }))
  })

  it('marks the category list query public so SSR may dehydrate it', async () => {
    const Host = defineComponent({
      setup() {
        const params = ref<CategoryParams>({ page: 0, size: 10 })
        useCategories(params)
        return () => h('div')
      },
    })
    render(Host, { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } })
    await waitFor(() => expect(client.getQueryCache().getAll()).toHaveLength(1))
    const query = client.getQueryCache().getAll()[0]
    expect(query?.meta).toEqual({ public: true })
    expect(query?.queryKey).toEqual(['categories', 'list', { page: 0, size: 10 }])
  })

  it('marks the category detail query public and disables it for an invalid identifier', async () => {
    const Host = defineComponent({
      setup() {
        const id = ref<number | null>(null)
        useCategory(id)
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
