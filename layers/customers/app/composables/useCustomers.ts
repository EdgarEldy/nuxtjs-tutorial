import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { useAuthStore } from '../../../../app/stores/auth'
import type { PageResponse } from '../../../../app/types/api'
import { useCustomersService } from '../services/customers'
import type { CustomerOrderParams, CustomerOrderResponse, CustomerParams, CustomerResponse } from '../types/customers'

/**
 * Loads a private, session-scoped page of customers.
 * The cache key embeds the session identifier so a signed-out or replaced session never sees stale data.
 * @param params - Reactive zero-based pagination and name search.
 * @returns A TanStack Vue query isolated per authenticated session.
 */
export function useCustomers(params: Ref<CustomerParams>): UseQueryReturnType<PageResponse<CustomerResponse>, Error> {
  const auth = useAuthStore()
  const service = useCustomersService()
  const queryKey = computed(() => ['customers', 'list', auth.jti, auth.sessionRevision, { ...params.value }] as const)
  return useQuery({
    queryKey,
    queryFn: ({ queryKey: key }) => service.getAll(key[4]),
    enabled: computed(() => import.meta.client && auth.isAuthenticated),
    // A placeholder from a previous session is discarded so a new sign-in never flashes stale rows.
    placeholderData: (previous, query) => (query?.queryKey[2] === auth.jti ? previous : undefined),
  })
}

/**
 * Loads one private customer detail, including ordered products and the computed total.
 * @param id - Reactive customer identifier, or null for an invalid route.
 * @returns A TanStack Vue query isolated per authenticated session.
 */
export function useCustomer(id: Ref<number | null>): UseQueryReturnType<CustomerResponse, Error> {
  const auth = useAuthStore()
  const service = useCustomersService()
  const queryKey = computed(() => ['customers', 'detail', auth.jti, auth.sessionRevision, id.value] as const)
  return useQuery({
    queryKey,
    enabled: computed(() => import.meta.client && auth.isAuthenticated && id.value !== null),
    queryFn: ({ queryKey: key }) => {
      const customerId = key[4]
      if (customerId === null) throw new Error('Invalid customer identifier')
      return service.getById(customerId)
    },
  })
}

/**
 * Loads one page of a customer's order history.
 * @param id - Reactive customer identifier, or null for an invalid route.
 * @param params - Reactive zero-based pagination parameters.
 * @returns A TanStack Vue query isolated per authenticated session.
 */
export function useCustomerOrders(
  id: Ref<number | null>,
  params: Ref<CustomerOrderParams>,
): UseQueryReturnType<PageResponse<CustomerOrderResponse>, Error> {
  const auth = useAuthStore()
  const service = useCustomersService()
  const queryKey = computed(() => ['customers', 'orders', auth.jti, auth.sessionRevision, id.value, { ...params.value }] as const)
  return useQuery({
    queryKey,
    enabled: computed(() => import.meta.client && auth.isAuthenticated && id.value !== null),
    queryFn: ({ queryKey: key }) => {
      const customerId = key[4]
      if (customerId === null) throw new Error('Invalid customer identifier')
      return service.getOrders(customerId, key[5])
    },
    placeholderData: (previous, query) => (query?.queryKey[2] === auth.jti ? previous : undefined),
  })
}
