/** Permission representation used by role assignments. */
export interface PermissionResponse {
  id: number
  resource: string
  action: string
}

/** Request body accepted by permission creation. */
export interface PermissionRequest {
  resource: string
  action: string
}

/** Zero-based pagination parameters for administrative permissions. */
export interface PermissionParams {
  page?: number
  size?: number
  sort?: string
}
