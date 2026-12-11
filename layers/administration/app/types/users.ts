import type { RoleResponse } from './roles'

/** Current account data returned by administrative user operations. */
export interface UserResponse {
  id: number
  first_name: string
  last_name: string
  username: string
  email: string
  enabled: boolean
  account_locked: boolean
  roles: RoleResponse[]
}

/** Editable administrative profile fields preserve the API model. */
export interface UpdateProfileRequest {
  username?: string
  email?: string
}

/** Role IDs added and removed in a single PATCH request. */
export interface UpdateUserRolesRequest {
  add?: number[]
  remove?: number[]
}

/** Zero-based pagination parameters for administrative users. */
export interface UserParams {
  page?: number
  size?: number
  sort?: string
}
