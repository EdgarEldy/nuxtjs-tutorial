// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render, waitFor } from '@testing-library/vue'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCreateCategoryMutation, useDeleteCategoryMutation, useUpdateCategoryMutation } from './useCategoryMutations'

const requests: InternalAxiosRequestConfig[] = []
let client: QueryClient

beforeEach(() => {
  requests.length = 0
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const adapter: AxiosAdapter = async (request) => {
    requests.push(request)
    return {
      data: { success: true, data: { id: 3, category_name: 'Books', created_at: '', updated_at: '', products: [] } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: request,
    }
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

describe('category mutations', () => {
  it('creates a category through the authenticated client and invalidates the public list cache', async () => {
    const { result, invalidateSpy } = mountMutation(useCreateCategoryMutation)
    await (result as ReturnType<typeof useCreateCategoryMutation>).mutateAsync({ category_name: 'Books' })
    expect(requests[0]).toMatchObject({ method: 'post', url: '/categories' })
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['categories'] }))
  })

  it('updates a category through the authenticated client and invalidates the public list cache', async () => {
    const { result, invalidateSpy } = mountMutation(useUpdateCategoryMutation)
    await (result as ReturnType<typeof useUpdateCategoryMutation>).mutateAsync({ id: 3, request: { category_name: 'Literature' } })
    expect(requests[0]).toMatchObject({ method: 'put', url: '/categories/3' })
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['categories'] }))
  })

  it('deletes a category through the authenticated client and invalidates the public list cache', async () => {
    const { result, invalidateSpy } = mountMutation(useDeleteCategoryMutation)
    await (result as ReturnType<typeof useDeleteCategoryMutation>).mutateAsync(3)
    expect(requests[0]).toMatchObject({ method: 'delete', url: '/categories/3' })
    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['categories'] }))
  })
})
