import type { ApiResponse, PageResponse } from '../../../../app/types/api'
import type { CustomerOrderParams, CustomerOrderResponse, CustomerParams, CustomerRequest, CustomerResponse } from '../types/customers'

/**
 * Creates customer operations for the current Nuxt application.
 * @returns UI-free customer reads and writes through the authenticated client.
 */
export function useCustomersService() {
  // Every customer endpoint is authenticated, so only the private client is needed here.
  const { $api } = useNuxtApp()

  /**
   * Reads an authenticated, paginated customer page, omitting an empty name search.
   * @param params - Zero-based page, size, optional sort and name search.
   * @returns The unwrapped customer page.
   */
  async function getAll(params: CustomerParams): Promise<PageResponse<CustomerResponse>> {
    const { page, size, sort } = params
    const search = params.search?.trim()
    const response = await $api.get<ApiResponse<PageResponse<CustomerResponse>>>('/customers', {
      params: { page, size, ...(sort ? { sort } : {}), ...(search ? { search } : {}) },
    })
    return response.data.data
  }

  /**
   * Reads one authenticated customer, including ordered products and the total.
   * @param id - Customer identifier.
   * @returns The unwrapped customer.
   */
  async function getById(id: number): Promise<CustomerResponse> {
    const response = await $api.get<ApiResponse<CustomerResponse>>(`/customers/${id}`)
    return response.data.data
  }

  /**
   * Reads one page of a customer's order history.
   * @param id - Customer identifier.
   * @param params - Zero-based page, size and optional sort.
   * @returns The unwrapped order page.
   */
  async function getOrders(id: number, params: CustomerOrderParams): Promise<PageResponse<CustomerOrderResponse>> {
    const { page, size, sort } = params
    const response = await $api.get<ApiResponse<PageResponse<CustomerOrderResponse>>>(`/customers/${id}/orders`, {
      params: { page, size, ...(sort ? { sort } : {}) },
    })
    return response.data.data
  }

  /**
   * Creates a customer through the authenticated administration client.
   * @param request - Customer fields accepted by the API.
   * @returns The unwrapped created customer.
   */
  async function create(request: CustomerRequest): Promise<CustomerResponse> {
    const response = await $api.post<ApiResponse<CustomerResponse>>('/customers', request)
    return response.data.data
  }

  /**
   * Replaces a customer and lets the caller handle a duplicate-email rejection.
   * @param id - Customer identifier.
   * @param request - Replacement customer fields.
   * @returns The unwrapped updated customer.
   */
  async function update(id: number, request: CustomerRequest): Promise<CustomerResponse> {
    const response = await $api.put<ApiResponse<CustomerResponse>>(`/customers/${id}`, request)
    return response.data.data
  }

  /**
   * Deletes a customer through the authenticated administration client.
   * @param id - Customer identifier.
   * @returns A promise that resolves after deletion.
   */
  async function deleteCustomer(id: number): Promise<void> {
    await $api.delete(`/customers/${id}`)
  }

  return { getAll, getById, getOrders, create, update, delete: deleteCustomer }
}
