import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { useAuthStore } from '../../../../app/stores/auth'
import type { PageResponse } from '../../../../app/types/api'
import { useOrdersService } from '../services/orders'
import type { OrderParams, OrderResponse } from '../types/orders'

/**
 * Loads a private, session-scoped page of orders.
 * The cache key embeds the session identifier so a signed-out or replaced session never sees stale data.
 * @param params - Reactive zero-based pagination and optional sort.
 * @returns A TanStack Vue query isolated per authenticated session.
 */
export function useOrders(params: Ref<OrderParams>): UseQueryReturnType<PageResponse<OrderResponse>, Error> {
  const auth = useAuthStore()
  const service = useOrdersService()
  const queryKey = computed(() => ['orders', 'list', auth.jti, auth.sessionRevision, { ...params.value }] as const)
  return useQuery({
    queryKey,
    queryFn: ({ queryKey: key }) => service.getAll(key[4]),
    enabled: computed(() => import.meta.client && auth.isAuthenticated),
    // A placeholder from a previous session is discarded so a new sign-in never flashes stale rows.
    placeholderData: (previous, query) => (query?.queryKey[2] === auth.jti ? previous : undefined),
  })
}

/**
 * Loads one private order detail, including its embedded customer, product and items.
 * @param id - Reactive order identifier, or null for an invalid route.
 * @returns A TanStack Vue query isolated per authenticated session.
 */
export function useOrder(id: Ref<number | null>): UseQueryReturnType<OrderResponse, Error> {
  const auth = useAuthStore()
  const service = useOrdersService()
  const queryKey = computed(() => ['orders', 'detail', auth.jti, auth.sessionRevision, id.value] as const)
  return useQuery({
    queryKey,
    enabled: computed(() => import.meta.client && auth.isAuthenticated && id.value !== null),
    queryFn: ({ queryKey: key }) => {
      const orderId = key[4]
      if (orderId === null) throw new Error('Invalid order identifier')
      return service.getById(orderId)
    },
  })
}
