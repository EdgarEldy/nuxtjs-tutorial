import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { useAuthStore } from '../../../../app/stores/auth'
import { useRolesService } from '../services/roles'
import type { RoleRequest, UpdateRolePermissionsRequest } from '../types/roles'

/** Variables passed to role create and update mutations. */
export interface RoleUpdateVariables { id: number; request: RoleRequest }
/** Variables passed to role permission assignment. */
export interface RolePermissionsVariables { id: number; request: UpdateRolePermissionsRequest }

/** Creates a role and refreshes private role caches. */
export function useCreateRoleMutation() {
  const service = useRolesService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (request: RoleRequest) => service.create(request),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[1] === 'roles' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}

/** Updates a role and refreshes private role caches. */
export function useUpdateRoleMutation() {
  const service = useRolesService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: ({ id, request }: RoleUpdateVariables) => service.update(id, request),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[1] === 'roles' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}

/** Deletes a role and refreshes private role and user caches. */
export function useDeleteRoleMutation() {
  const service = useRolesService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (id: number) => service.delete(id),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}

/** Sends a permission assignment diff and refreshes private role caches. */
export function useUpdateRolePermissionsMutation() {
  const service = useRolesService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: ({ id, request }: RolePermissionsVariables) => service.updatePermissions(id, request),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}
