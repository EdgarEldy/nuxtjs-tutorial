// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render, waitFor } from '@testing-library/vue'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCreateProductMutation, useDeleteProductMutation, useUpdateProductMutation } from './useProductMutations'

const requests: InternalAxiosRequestConfig[] = []
let client: QueryClient
const product = { id: 7, product_name: 'Coffee', unit_price: 12.5, description: '', active: true, category_id: 3, category_name: 'Food', images: [] }

beforeEach(() => {
  requests.length = 0
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const adapter: AxiosAdapter = async (request) => {
    requests.push(request)
    return { data: { success: true, data: product }, status: 200, statusText: 'OK', headers: {}, config: request }
  }
  vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter }) }))
})

/**
 * Mounts a host component that invokes the given mutation hook and spies on cache invalidation.
 * @param useHook - The mutation composable under test.
 * @returns The mutation's reactive result and an invalidation spy.
 */
function mountMutation<T>(useHook: () => T) {
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries')
  let result!: T
  const Host = defineComponent({
    setup() {
      result = useHook()
      return () => h('div')
    },
  })
  render(Host, { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } })
  return { result, invalidateSpy }
}

describe('product mutations', () => {
  it('creates a product through the authenticated client and invalidates product and category caches', async () => {
    const { result, invalidateSpy } = mountMutation(useCreateProductMutation)
    await (result as ReturnType<typeof useCreateProductMutation>).mutateAsync({ category_id: 3, product_name: 'Coffee', unit_price: 12.5 })
    expect(requests[0]).toMatchObject({ method: 'post', url: '/products' })
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['products'] })
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['categories'] })
    })
  })

  it('updates a product through the authenticated client and invalidates product and category caches', async () => {
    const { result, invalidateSpy } = mountMutation(useUpdateProductMutation)
    await (result as ReturnType<typeof useUpdateProductMutation>).mutateAsync({ id: 7, request: { category_id: 3, product_name: 'Coffee', unit_price: 15 } })
    expect(requests[0]).toMatchObject({ method: 'put', url: '/products/7' })
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['products'] })
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['categories'] })
    })
  })

  it('deletes a product through the authenticated client and invalidates product and category caches', async () => {
    const { result, invalidateSpy } = mountMutation(useDeleteProductMutation)
    await (result as ReturnType<typeof useDeleteProductMutation>).mutateAsync(7)
    expect(requests[0]).toMatchObject({ method: 'delete', url: '/products/7' })
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['products'] })
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['categories'] })
    })
  })
})
