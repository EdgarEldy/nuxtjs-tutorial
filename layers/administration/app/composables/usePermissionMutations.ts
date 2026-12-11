import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { useAuthStore } from '../../../../app/stores/auth'
import { usePermissionsService } from '../services/permissions'
import type { PermissionRequest } from '../types/permissions'

/** Creates a permission and refreshes private permission and role caches. */
export function useCreatePermissionMutation() {
  const service = usePermissionsService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (request: PermissionRequest) => service.create(request),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}

/** Deletes a permission and retains the row when the server rejects assignment deletion. */
export function useDeletePermissionMutation() {
  const service = usePermissionsService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (id: number) => service.delete(id),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}
