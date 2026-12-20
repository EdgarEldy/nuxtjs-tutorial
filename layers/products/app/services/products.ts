import type { ApiResponse, PageResponse } from '../../../../app/types/api'
import type { ProductParams, ProductRequest, ProductResponse } from '../types/products'

/**
 * Creates product operations for the current Nuxt application.
 * @returns UI-free product reads and writes, split across the public and authenticated clients.
 */
export function useProductsService() {
  // Nuxt provides clients per application, so a service must not keep them in a singleton.
  const { $api, $publicApi } = useNuxtApp()

  /**
   * Reads a public, filtered product page without attaching a session token.
   * @param params - Zero-based page, size, optional sort and the category, name and price filters.
   * @returns The unwrapped product page.
   */
  async function getAll(params: ProductParams): Promise<PageResponse<ProductResponse>> {
    const { page, size, categoryId, minPrice, maxPrice } = params
    const sort = params.sort?.trim()
    const productName = params.productName?.trim()
    // Optional filters are sent only when present and valid, never as empty, zero or NaN.
    const response = await $publicApi.get<ApiResponse<PageResponse<ProductResponse>>>('/products', {
      params: {
        page,
        size,
        ...(sort ? { sort } : {}),
        ...(categoryId != null && Number.isInteger(categoryId) && categoryId > 0 ? { categoryId } : {}),
        ...(productName ? { productName } : {}),
        ...(minPrice != null && Number.isFinite(minPrice) && minPrice > 0 ? { minPrice } : {}),
        ...(maxPrice != null && Number.isFinite(maxPrice) && maxPrice > 0 ? { maxPrice } : {}),
      },
    })
    return response.data.data
  }

  /**
   * Reads the public product detail, including its images.
   * @param id - Product identifier.
   * @returns The unwrapped product.
   */
  async function getById(id: number): Promise<ProductResponse> {
    const response = await $publicApi.get<ApiResponse<ProductResponse>>(`/products/${id}`)
    return response.data.data
  }

  /**
   * Creates a product through the authenticated administration client.
   * @param request - Product fields accepted by the API.
   * @returns The unwrapped created product.
   */
  async function create(request: ProductRequest): Promise<ProductResponse> {
    const response = await $api.post<ApiResponse<ProductResponse>>('/products', request)
    return response.data.data
  }

  /**
   * Replaces a product and lets the caller handle a concurrent modification.
   * @param id - Product identifier.
   * @param request - Replacement product fields.
   * @returns The unwrapped updated product.
   */
  async function update(id: number, request: ProductRequest): Promise<ProductResponse> {
    const response = await $api.put<ApiResponse<ProductResponse>>(`/products/${id}`, request)
    return response.data.data
  }

  /**
   * Deletes a product through the authenticated administration client.
   * @param id - Product identifier.
   * @returns A promise that resolves after deletion.
   */
  async function deleteProduct(id: number): Promise<void> {
    await $api.delete(`/products/${id}`)
  }

  return { getAll, getById, create, update, delete: deleteProduct }
}
