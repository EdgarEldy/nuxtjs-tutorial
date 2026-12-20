import { useMutation, useQueryClient, type QueryClient, type UseMutationReturnType } from '@tanstack/vue-query'
import { useAuthStore } from '../../../../app/stores/auth'
import { useCartService } from '../services/cart'
import { useOrdersService } from '../services/orders'
import type {
  CartItemRequest, CartItemUpdateRequest, CartResponse,
  OrderRequest, OrderResponse, OrderStatusUpdateRequest,
} from '../types/orders'

/** Identifies the order and replacement fields for a direct update mutation. */
export interface OrderUpdateVariables {
  id: number
  request: OrderRequest
}

/** Identifies the order and requested status for a status mutation. */
export interface OrderStatusVariables {
  id: number
  request: OrderStatusUpdateRequest
}

/** Identifies a cart line and its replacement quantity. */
export interface CartItemUpdateVariables {
  itemId: number
  request: CartItemUpdateRequest
}

/**
 * Invalidates every cached order query belonging to the current session.
 * @param queryClient - The active Vue Query client.
 * @param jti - The current session identifier.
 * @returns Nothing; matching queries are marked stale and refetched.
 */
function invalidateOrders(queryClient: QueryClient, jti: string | null): void {
  void queryClient.invalidateQueries({
    predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'orders' && query.queryKey[2] === jti,
  })
}

/**
 * Invalidates every cached customer query belonging to the current session.
 * An order changes a customer's order history and ordered-products total, so both must refresh.
 * @param queryClient - The active Vue Query client.
 * @param jti - The current session identifier.
 * @returns Nothing; matching queries are marked stale and refetched.
 */
function invalidateCustomers(queryClient: QueryClient, jti: string | null): void {
  void queryClient.invalidateQueries({
    predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'customers' && query.queryKey[2] === jti,
  })
}

/**
 * Invalidates the cached cart belonging to the current session.
 * @param queryClient - The active Vue Query client.
 * @param jti - The current session identifier.
 * @returns Nothing; the matching cart query is marked stale and refetched.
 */
function invalidateCart(queryClient: QueryClient, jti: string | null): void {
  void queryClient.invalidateQueries({
    predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'cart' && query.queryKey[1] === jti,
  })
}

/**
 * Checks out the current cart and refreshes the order, customer and cart caches.
 * @returns A mutation taking no variables; the server reports the created order and its total.
 */
export function useCheckoutMutation(): UseMutationReturnType<OrderResponse, Error, void, unknown> {
  const service = useOrdersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: () => service.checkout(),
    onSuccess: () => {
      invalidateOrders(queryClient, auth.jti)
      invalidateCustomers(queryClient, auth.jti)
      invalidateCart(queryClient, auth.jti)
    },
    gcTime: 0,
  })
}

/**
 * Replaces an order's customer, product and quantity directly, without touching the cart.
 * @returns A mutation accepting an identifier and replacement fields.
 */
export function useUpdateOrderMutation(): UseMutationReturnType<OrderResponse, Error, OrderUpdateVariables, unknown> {
  const service = useOrdersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: ({ id, request }: OrderUpdateVariables) => service.update(id, request),
    onSuccess: () => {
      invalidateOrders(queryClient, auth.jti)
      invalidateCustomers(queryClient, auth.jti)
    },
    gcTime: 0,
  })
}

/**
 * Changes an order's status through the ADMIN-only endpoint.
 * @returns A mutation accepting an identifier and the requested status.
 */
export function useUpdateOrderStatusMutation(): UseMutationReturnType<OrderResponse, Error, OrderStatusVariables, unknown> {
  const service = useOrdersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: ({ id, request }: OrderStatusVariables) => service.updateStatus(id, request),
    onSuccess: () => invalidateOrders(queryClient, auth.jti),
    gcTime: 0,
  })
}

/**
 * Deletes an order through the ADMIN-only endpoint and refreshes order and customer histories.
 * @returns A mutation accepting an order identifier.
 */
export function useDeleteOrderMutation(): UseMutationReturnType<void, Error, number, unknown> {
  const service = useOrdersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (id: number) => service.delete(id),
    onSuccess: () => {
      invalidateOrders(queryClient, auth.jti)
      invalidateCustomers(queryClient, auth.jti)
    },
    gcTime: 0,
  })
}

/**
 * Adds a product and quantity to the current account's cart.
 * @returns A mutation accepting the cart item request.
 */
export function useAddCartItemMutation(): UseMutationReturnType<CartResponse, Error, CartItemRequest, unknown> {
  const service = useCartService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (request: CartItemRequest) => service.addItem(request),
    onSuccess: () => invalidateCart(queryClient, auth.jti),
    gcTime: 0,
  })
}

/**
 * Replaces a cart item's quantity.
 * @returns A mutation accepting the cart item identifier and replacement quantity.
 */
export function useUpdateCartItemMutation(): UseMutationReturnType<CartResponse, Error, CartItemUpdateVariables, unknown> {
  const service = useCartService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: ({ itemId, request }: CartItemUpdateVariables) => service.updateItem(itemId, request),
    onSuccess: () => invalidateCart(queryClient, auth.jti),
    gcTime: 0,
  })
}

/**
 * Removes a single cart item without clearing the remaining lines.
 * @returns A mutation accepting a cart item identifier.
 */
export function useRemoveCartItemMutation(): UseMutationReturnType<CartResponse, Error, number, unknown> {
  const service = useCartService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (itemId: number) => service.removeItem(itemId),
    onSuccess: () => invalidateCart(queryClient, auth.jti),
    gcTime: 0,
  })
}

/**
 * Clears every item from the current cart.
 * @returns A mutation taking no variables.
 */
export function useClearCartMutation(): UseMutationReturnType<CartResponse, Error, void, unknown> {
  const service = useCartService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: () => service.clear(),
    onSuccess: () => invalidateCart(queryClient, auth.jti),
    gcTime: 0,
  })
}
