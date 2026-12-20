import { useQuery } from '@tanstack/vue-query'
import type { Ref } from 'vue'
import { useAuthStore } from '../../../../app/stores/auth'
import { usePermissionsService } from '../services/permissions'
import type { PermissionParams } from '../types/permissions'

/**
 * Loads a private, session-scoped page of permissions.
 * @param params - Reactive pagination parameters.
 * @returns A permission list query.
 */
export function usePermissions(params: Ref<PermissionParams>) {
  const auth = useAuthStore()
  const service = usePermissionsService()
  return useQuery({
    queryKey: ['admin', 'permissions', auth.jti, auth.sessionRevision, params],
    queryFn: () => service.getAll(params.value),
    enabled: computed(() => import.meta.client && auth.isAdmin),
  })
}
