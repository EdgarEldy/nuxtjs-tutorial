// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../../../app/stores/auth'
import {
  useAddCartItemMutation, useCheckoutMutation, useClearCartMutation, useDeleteOrderMutation,
  useRemoveCartItemMutation, useUpdateCartItemMutation, useUpdateOrderMutation, useUpdateOrderStatusMutation,
} from './useOrderMutations'

const order = {
  id: 5, order_number: 'ORD-5', status: 'CONFIRMED', customer: null, product: null,
  quantity: 2, total_amount: 25, items: [],
}
const cart = { id: 1, items: [], total: 0 }
const requests: InternalAxiosRequestConfig[] = []

/**
 * Produces a token carrying the given session identifier.
 * @param jti - Session identifier to embed in the fixture.
 * @returns A compact unsigned token.
 */
function token(jti: string): string {
  const payload = JSON.stringify({ sub: 'alex', jti, roles: ['ADMIN'], permissions: [], exp: Math.floor(Date.now() / 1000) + 3600 })
  return `h.${btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`
}

beforeEach(() => {
  requests.length = 0
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore()
  auth.setToken(token('session-a'))
  const adapter: AxiosAdapter = async (request) => {
    requests.push(request)
    const data = request.url?.startsWith('/cart') ? cart : order
    return { data: { success: true, data }, status: 200, statusText: 'OK', headers: {}, config: request }
  }
  vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter }) }))
})

/**
 * Mounts a host component that invokes the given mutation hook within the active query client.
 * @param useHook - The mutation composable under test.
 * @returns The mutation's reactive result and an invalidation spy.
 */
function mountMutation<T>(useHook: () => T) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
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

describe('order mutations', () => {
  it('checks out the cart with no request body and refreshes orders, customers and the cart', async () => {
    const { result, invalidateSpy } = mountMutation(useCheckoutMutation)
    await (result as ReturnType<typeof useCheckoutMutation>).mutateAsync()
    expect(requests).toMatchObject([{ method: 'post', url: '/orders' }])
    expect(requests[0]?.data).toBeUndefined()
    expect(invalidateSpy).toHaveBeenCalledTimes(3)
  })

  it('replaces an order directly and refreshes orders and customers', async () => {
    const { result, invalidateSpy } = mountMutation(useUpdateOrderMutation)
    await (result as ReturnType<typeof useUpdateOrderMutation>).mutateAsync({ id: 5, request: { customer_id: 3, product_id: 7, quantity: 2 } })
    expect(requests).toMatchObject([{ method: 'put', url: '/orders/5' }])
    expect(invalidateSpy).toHaveBeenCalledTimes(2)
  })

  it('changes an order status and refreshes orders', async () => {
    const { result, invalidateSpy } = mountMutation(useUpdateOrderStatusMutation)
    await (result as ReturnType<typeof useUpdateOrderStatusMutation>).mutateAsync({ id: 5, request: { status: 'CONFIRMED' } })
    expect(requests).toMatchObject([{ method: 'patch', url: '/orders/5/status' }])
    expect(invalidateSpy).toHaveBeenCalledTimes(1)
    const filters = invalidateSpy.mock.calls[0]?.[0]
    const predicate = filters && 'predicate' in filters ? filters.predicate : undefined
    expect(predicate?.({ queryKey: ['orders', 'list', 'session-a'] } as never)).toBe(true)
    expect(predicate?.({ queryKey: ['orders', 'list', 'session-b'] } as never)).toBe(false)
  })

  it('deletes an order and refreshes orders and customers', async () => {
    const { result, invalidateSpy } = mountMutation(useDeleteOrderMutation)
    await (result as ReturnType<typeof useDeleteOrderMutation>).mutateAsync(5)
    expect(requests).toMatchObject([{ method: 'delete', url: '/orders/5' }])
    expect(invalidateSpy).toHaveBeenCalledTimes(2)
  })

  it('adds, updates, removes and clears cart items, each refreshing only the cart', async () => {
    const add = mountMutation(useAddCartItemMutation)
    await (add.result as ReturnType<typeof useAddCartItemMutation>).mutateAsync({ product_id: 7, quantity: 2 })
    expect(requests[0]).toMatchObject({ method: 'post', url: '/cart/items' })

    const update = mountMutation(useUpdateCartItemMutation)
    await (update.result as ReturnType<typeof useUpdateCartItemMutation>).mutateAsync({ itemId: 9, request: { quantity: 3 } })
    expect(requests[1]).toMatchObject({ method: 'patch', url: '/cart/items/9' })

    const remove = mountMutation(useRemoveCartItemMutation)
    await (remove.result as ReturnType<typeof useRemoveCartItemMutation>).mutateAsync(9)
    expect(requests[2]).toMatchObject({ method: 'delete', url: '/cart/items/9' })

    const clear = mountMutation(useClearCartMutation)
    await (clear.result as ReturnType<typeof useClearCartMutation>).mutateAsync()
    expect(requests[3]).toMatchObject({ method: 'delete', url: '/cart' })

    for (const mutation of [add, update, remove, clear]) {
      expect(mutation.invalidateSpy).toHaveBeenCalledTimes(1)
      const filters = mutation.invalidateSpy.mock.calls[0]?.[0]
      const predicate = filters && 'predicate' in filters ? filters.predicate : undefined
      expect(predicate?.({ queryKey: ['cart', 'session-a'] } as never)).toBe(true)
      expect(predicate?.({ queryKey: ['orders', 'session-a'] } as never)).toBe(false)
    }
  })
})
