import type { ApiResponse, PageResponse } from '../../../../app/types/api'
import type { PermissionParams, PermissionRequest, PermissionResponse } from '../types/permissions'

/**
 * Creates permission operations for the current Nuxt application.
 * @returns UI-free permission list, create and delete methods.
 */
export function usePermissionsService() {
  const { $api } = useNuxtApp()

  /** Loads a server-paginated permission page. */
  async function getAll(params: PermissionParams): Promise<PageResponse<PermissionResponse>> {
    const { page, size, sort } = params
    const response = await $api.get<ApiResponse<PageResponse<PermissionResponse>>>('/permissions', {
      params: { page, size, ...(sort ? { sort } : {}) },
    })
    return response.data.data
  }

  /** Creates a permission. */
  async function create(request: PermissionRequest): Promise<PermissionResponse> {
    const response = await $api.post<ApiResponse<PermissionResponse>>('/permissions', request)
    return response.data.data
  }

  /** Deletes a permission through the authenticated client. */
  async function deletePermission(id: number): Promise<void> {
    await $api.delete(`/permissions/${id}`)
  }

  return { getAll, create, delete: deletePermission }
}
