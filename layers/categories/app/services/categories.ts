import type { ApiResponse, PageResponse } from '../../../../app/types/api'
import type { CategoryParams, CategoryRequest, CategoryResponse } from '../types/categories'

/**
 * Creates category operations for the current Nuxt application.
 * @returns UI-free category reads and writes, split across the public and authenticated clients.
 */
export function useCategoriesService() {
  // Nuxt provides clients per application, so a service must not keep them in a singleton.
  const { $api, $publicApi } = useNuxtApp()

  /**
   * Reads a public category page without attaching a session token.
   * @param params - Zero-based page, size and optional sort.
   * @returns The unwrapped category page.
   */
  async function getAll(params: CategoryParams): Promise<PageResponse<CategoryResponse>> {
    const { page, size, sort } = params
    const response = await $publicApi.get<ApiResponse<PageResponse<CategoryResponse>>>('/categories', {
      params: { page, size, ...(sort ? { sort } : {}) },
    })
    return response.data.data
  }

  /**
   * Reads the public detail representation, including its products.
   * @param id - Category identifier.
   * @returns The unwrapped category.
   */
  async function getById(id: number): Promise<CategoryResponse> {
    const response = await $publicApi.get<ApiResponse<CategoryResponse>>(`/categories/${id}`)
    return response.data.data
  }

  /**
   * Creates a category through the authenticated administration client.
   * @param request - Category name.
   * @returns The unwrapped created category.
   */
  async function create(request: CategoryRequest): Promise<CategoryResponse> {
    const response = await $api.post<ApiResponse<CategoryResponse>>('/categories', request)
    return response.data.data
  }

  /**
   * Updates a category through the authenticated administration client.
   * @param id - Category identifier.
   * @param request - Updated category name.
   * @returns The unwrapped updated category.
   */
  async function update(id: number, request: CategoryRequest): Promise<CategoryResponse> {
    const response = await $api.put<ApiResponse<CategoryResponse>>(`/categories/${id}`, request)
    return response.data.data
  }

  /**
   * Deletes a category while leaving business-rule rejections to the caller.
   * @param id - Category identifier.
   * @returns A promise that resolves after deletion.
   */
  async function deleteCategory(id: number): Promise<void> {
    await $api.delete(`/categories/${id}`)
  }

  return { getAll, getById, create, update, delete: deleteCategory }
}
