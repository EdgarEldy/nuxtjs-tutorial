import { useQuery } from '@tanstack/vue-query'
import type { Ref } from 'vue'
import { useAuthStore } from '../../../../app/stores/auth'
import { useRolesService } from '../services/roles'
import type { RoleParams } from '../types/roles'

/**
 * Loads a private, session-scoped page of administrative roles.
 * @param params - Reactive pagination parameters.
 * @returns A role list query.
 */
export function useRoles(params: Ref<RoleParams>) {
  const auth = useAuthStore()
  const service = useRolesService()
  return useQuery({
    queryKey: ['admin', 'roles', auth.jti, auth.sessionRevision, params],
    queryFn: () => service.getAll(params.value),
    enabled: computed(() => import.meta.client && auth.isAdmin),
  })
}
