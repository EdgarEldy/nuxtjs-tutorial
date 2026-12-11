import type { PermissionResponse } from './permissions'

/** Role representation returned by role and user operations. */
export interface RoleResponse {
  id: number
  role_name: string
  permissions: PermissionResponse[]
}

/** Request body accepted by role creation and update. */
export interface RoleRequest {
  role_name: string
}

/** Permission IDs changed in a single role assignment PATCH. */
export interface UpdateRolePermissionsRequest {
  add?: number[]
  remove?: number[]
}

/** Zero-based pagination parameters for administrative roles. */
export interface RoleParams {
  page?: number
  size?: number
  sort?: string
}
