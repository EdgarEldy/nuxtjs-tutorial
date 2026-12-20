import type { ApiResponse, PageResponse } from '../../../../app/types/api'
import type { OrderParams, OrderRequest, OrderResponse, OrderStatusUpdateRequest } from '../types/orders'

/**
 * Creates order operations for the current Nuxt application.
 * @returns UI-free order reads and writes through the authenticated client.
 */
export function useOrdersService() {
  // Every order endpoint is authenticated, so only the private client is needed here.
  const { $api } = useNuxtApp()

  /**
   * Reads the flat, authenticated order page using only the documented pagination parameters.
   * @param params - Zero-based page, size and optional sort.
   * @returns The unwrapped order page.
   */
  async function getAll(params: OrderParams): Promise<PageResponse<OrderResponse>> {
    const { page, size, sort } = params
    const response = await $api.get<ApiResponse<PageResponse<OrderResponse>>>('/orders', {
      params: { page, size, ...(sort ? { sort } : {}) },
    })
    return response.data.data
  }

  /**
   * Reads one order, including its embedded customer, product and items.
   * @param id - Order identifier.
   * @returns The unwrapped order.
   */
  async function getById(id: number): Promise<OrderResponse> {
    const response = await $api.get<ApiResponse<OrderResponse>>(`/orders/${id}`)
    return response.data.data
  }

  /**
   * Checks out the current cart; the endpoint intentionally receives no request body.
   * @returns The created order with its server-computed, authoritative total.
   */
  async function checkout(): Promise<OrderResponse> {
    const response = await $api.post<ApiResponse<OrderResponse>>('/orders')
    return response.data.data
  }

  /**
   * Replaces an order's customer, product and quantity directly, without touching the cart.
   * @param id - Order identifier.
   * @param request - Replacement customer, product and quantity.
   * @returns The updated order with its server-computed total.
   */
  async function update(id: number, request: OrderRequest): Promise<OrderResponse> {
    const response = await $api.put<ApiResponse<OrderResponse>>(`/orders/${id}`, request)
    return response.data.data
  }

  /**
   * Requests an order status transition through the ADMIN-only endpoint.
   * @param id - Order identifier.
   * @param request - The requested status.
   * @returns The updated order.
   */
  async function updateStatus(id: number, request: OrderStatusUpdateRequest): Promise<OrderResponse> {
    const response = await $api.patch<ApiResponse<OrderResponse>>(`/orders/${id}/status`, request)
    return response.data.data
  }

  /**
   * Deletes an order through the ADMIN-only endpoint.
   * @param id - Order identifier.
   * @returns A promise that resolves after deletion.
   */
  async function deleteOrder(id: number): Promise<void> {
    await $api.delete(`/orders/${id}`)
  }

  return { getAll, getById, checkout, update, updateStatus, delete: deleteOrder }
}
