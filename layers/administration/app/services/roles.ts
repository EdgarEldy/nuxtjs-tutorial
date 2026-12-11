import type { ApiResponse, PageResponse } from '../../../../app/types/api'
import type { RoleParams, RoleRequest, RoleResponse, UpdateRolePermissionsRequest } from '../types/roles'

/**
 * Creates role operations for the current Nuxt application.
 * @returns UI-free role CRUD and assignment methods.
 */
export function useRolesService() {
  const { $api } = useNuxtApp()

  /** Loads a server-paginated role page. */
  async function getAll(params: RoleParams): Promise<PageResponse<RoleResponse>> {
    const { page, size, sort } = params
    const response = await $api.get<ApiResponse<PageResponse<RoleResponse>>>('/roles', {
      params: { page, size, ...(sort ? { sort } : {}) },
    })
    return response.data.data
  }

  /** Creates a role. */
  async function create(request: RoleRequest): Promise<RoleResponse> {
    const response = await $api.post<ApiResponse<RoleResponse>>('/roles', request)
    return response.data.data
  }

  /** Updates a role name. */
  async function update(id: number, request: RoleRequest): Promise<RoleResponse> {
    const response = await $api.put<ApiResponse<RoleResponse>>(`/roles/${id}`, request)
    return response.data.data
  }

  /** Deletes a role through the authenticated client. */
  async function deleteRole(id: number): Promise<void> {
    await $api.delete(`/roles/${id}`)
  }

  /** Sends only permission IDs added or removed for a role. */
  async function updatePermissions(id: number, request: UpdateRolePermissionsRequest): Promise<RoleResponse> {
    const response = await $api.patch<ApiResponse<RoleResponse>>(`/roles/${id}/permissions`, request)
    return response.data.data
  }

  return { getAll, create, update, delete: deleteRole, updatePermissions }
}
