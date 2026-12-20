import { useQuery, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { useAuthStore } from '../../../../app/stores/auth'
import { useCartService } from '../services/cart'
import type { CartResponse } from '../types/orders'

/**
 * Loads the current account's cart in a cache entry scoped to the authenticated session.
 * The cart is only fetched while the create-order dialog is actively using it.
 * @param active - Whether the caller currently needs the cart, such as the open create dialog.
 * @returns A TanStack Vue query isolated per authenticated session.
 */
export function useCart(active: Ref<boolean>): UseQueryReturnType<CartResponse, Error> {
  const auth = useAuthStore()
  const service = useCartService()
  const queryKey = computed(() => ['cart', auth.jti, auth.sessionRevision] as const)
  return useQuery({
    queryKey,
    queryFn: () => service.getCart(),
    enabled: computed(() => import.meta.client && active.value && auth.isAuthenticated),
    // A placeholder from a previous session is discarded so a new sign-in never flashes stale items.
    placeholderData: (previous, query) => (query?.queryKey[1] === auth.jti ? previous : undefined),
  })
}
