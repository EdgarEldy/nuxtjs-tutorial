// @vitest-environment jsdom
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { render } from '@testing-library/vue'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../../../app/stores/auth'
import { useCreateCustomerMutation, useDeleteCustomerMutation, useUpdateCustomerMutation } from './useCustomerMutations'

const customer = { id: 3, first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St', products: [], total: 0 }
const requests: InternalAxiosRequestConfig[] = []
let client: QueryClient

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
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const adapter: AxiosAdapter = async (request) => {
    requests.push(request)
    return { data: { success: true, data: customer }, status: 200, statusText: 'OK', headers: {}, config: request }
  }
  vi.stubGlobal('useNuxtApp', () => ({ $api: axios.create({ adapter }) }))
})

/**
 * Mounts a host component that invokes the given mutation hook within the active Pinia and query client.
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

describe('customer mutations', () => {
  it('creates a customer through the authenticated client and invalidates the current session cache', async () => {
    const { result, invalidateSpy } = mountMutation(useCreateCustomerMutation)
    await (result as ReturnType<typeof useCreateCustomerMutation>).mutateAsync({
      first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St',
    })
    expect(requests[0]).toMatchObject({ method: 'post', url: '/customers' })
    expect(invalidateSpy).toHaveBeenCalled()
    const filters = invalidateSpy.mock.calls[0]?.[0]
    const predicate = filters && 'predicate' in filters ? filters.predicate : undefined
    expect(predicate?.({ queryKey: ['customers', 'list', 'session-a'] } as never)).toBe(true)
    expect(predicate?.({ queryKey: ['customers', 'list', 'session-b'] } as never)).toBe(false)
  })

  it('updates a customer through the authenticated client and invalidates the current session cache', async () => {
    const { result, invalidateSpy } = mountMutation(useUpdateCustomerMutation)
    await (result as ReturnType<typeof useUpdateCustomerMutation>).mutateAsync({
      id: 3, request: { first_name: 'Alex', last_name: 'Lee', telephone: '+1 555-0100', email: 'alex@example.com', address: '1 Main St' },
    })
    expect(requests[0]).toMatchObject({ method: 'put', url: '/customers/3' })
    expect(invalidateSpy).toHaveBeenCalled()
  })

  it('deletes a customer through the authenticated client and invalidates the current session cache', async () => {
    const { result, invalidateSpy } = mountMutation(useDeleteCustomerMutation)
    await (result as ReturnType<typeof useDeleteCustomerMutation>).mutateAsync(3)
    expect(requests[0]).toMatchObject({ method: 'delete', url: '/customers/3' })
    expect(invalidateSpy).toHaveBeenCalled()
  })
})
