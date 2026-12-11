import type { ApiResponse, PageResponse } from '../../../../app/types/api'
import type { UpdateProfileRequest, UpdateUserRolesRequest, UserParams, UserResponse } from '../types/users'

/**
 * Creates administrative user operations for the current Nuxt application.
 * @returns Services that remove API envelopes and preserve snake_case fields.
 */
export function useUsersService() {
  const { $api } = useNuxtApp()

  /** Loads a server-paginated user page. */
  async function getAll(params: UserParams): Promise<PageResponse<UserResponse>> {
    const { page, size, sort } = params
    const response = await $api.get<ApiResponse<PageResponse<UserResponse>>>('/users', {
      params: { page, size, ...(sort ? { sort } : {}) },
    })
    return response.data.data
  }

  /** Loads one administrative user with assignments. */
  async function getById(id: number): Promise<UserResponse> {
    const response = await $api.get<ApiResponse<UserResponse>>(`/users/${id}`)
    return response.data.data
  }

  /** Updates username or email for one user. */
  async function update(id: number, request: UpdateProfileRequest): Promise<UserResponse> {
    const response = await $api.put<ApiResponse<UserResponse>>(`/users/${id}`, request)
    return response.data.data
  }

  /** Deletes one user through the authenticated client. */
  async function deleteUser(id: number): Promise<void> {
    await $api.delete(`/users/${id}`)
  }

  /** Locks one user account. */
  async function lock(id: number): Promise<UserResponse> {
    const response = await $api.patch<ApiResponse<UserResponse>>(`/users/${id}/lock`)
    return response.data.data
  }

  /** Unlocks one user account. */
  async function unlock(id: number): Promise<UserResponse> {
    const response = await $api.patch<ApiResponse<UserResponse>>(`/users/${id}/unlock`)
    return response.data.data
  }

  /** Sends only role IDs added or removed by the user assignment dialog. */
  async function updateRoles(id: number, request: UpdateUserRolesRequest): Promise<UserResponse> {
    const response = await $api.patch<ApiResponse<UserResponse>>(`/users/${id}/roles`, request)
    return response.data.data
  }

  return { getAll, getById, update, delete: deleteUser, lock, unlock, updateRoles }
}
