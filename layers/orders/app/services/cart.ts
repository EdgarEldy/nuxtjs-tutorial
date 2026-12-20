import type { ApiResponse } from '../../../../app/types/api'
import type { CartItemRequest, CartItemUpdateRequest, CartResponse } from '../types/orders'

/**
 * Creates cart operations for the current Nuxt application.
 * @returns UI-free cart reads and writes through the authenticated client.
 */
export function useCartService() {
  // The cart belongs to the signed-in account, so only the private client is needed here.
  const { $api } = useNuxtApp()

  /**
   * Reads the current account's cart without discarding its existing items.
   * @returns The unwrapped cart and its server-computed, estimate-only total.
   */
  async function getCart(): Promise<CartResponse> {
    const response = await $api.get<ApiResponse<CartResponse>>('/cart')
    return response.data.data
  }

  /**
   * Adds a product and quantity to the current account's cart.
   * @param request - Product identifier and positive quantity.
   * @returns The updated cart returned by the server.
   */
  async function addItem(request: CartItemRequest): Promise<CartResponse> {
    const response = await $api.post<ApiResponse<CartResponse>>('/cart/items', request)
    return response.data.data
  }

  /**
   * Replaces a cart item's quantity.
   * @param itemId - Cart item identifier, not the product identifier.
   * @param request - The replacement quantity.
   * @returns The updated cart.
   */
  async function updateItem(itemId: number, request: CartItemUpdateRequest): Promise<CartResponse> {
    const response = await $api.patch<ApiResponse<CartResponse>>(`/cart/items/${itemId}`, request)
    return response.data.data
  }

  /**
   * Removes a single cart item without clearing the remaining lines.
   * @param itemId - Cart item identifier.
   * @returns The updated cart.
   */
  async function removeItem(itemId: number): Promise<CartResponse> {
    const response = await $api.delete<ApiResponse<CartResponse>>(`/cart/items/${itemId}`)
    return response.data.data
  }

  /**
   * Explicitly clears every item from the current cart.
   * @returns The emptied cart as returned by the server.
   */
  async function clear(): Promise<CartResponse> {
    const response = await $api.delete<ApiResponse<CartResponse>>('/cart')
    return response.data.data
  }

  return { getCart, addItem, updateItem, removeItem, clear }
}
