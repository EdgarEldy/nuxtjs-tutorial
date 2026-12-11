import { useQuery } from '@tanstack/vue-query'
import type { Ref } from 'vue'
import { useAuthStore } from '../../../../app/stores/auth'
import { useUsersService } from '../services/users'
import type { UserParams } from '../types/users'

/**
 * Loads a private, session-scoped page of administrative users.
 * @param params - Reactive zero-based pagination parameters.
 * @returns A TanStack Vue query with private-cache isolation.
 */
export function useUsers(params: Ref<UserParams>) {
  const auth = useAuthStore()
  const service = useUsersService()
  return useQuery({
    queryKey: ['admin', 'users', auth.jti, auth.sessionRevision, params],
    queryFn: () => service.getAll(params.value),
    enabled: computed(() => import.meta.client && auth.isAdmin),
  })
}

/**
 * Loads one private user detail only when an ID is available.
 * @param id - Reactive user ID or null.
 * @returns A user detail query.
 */
export function useUser(id: Ref<number | null>) {
  const auth = useAuthStore()
  const service = useUsersService()
  return useQuery({
    queryKey: ['admin', 'users', auth.jti, auth.sessionRevision, 'detail', id],
    queryFn: () => id.value === null ? Promise.resolve(null) : service.getById(id.value),
    enabled: computed(() => import.meta.client && auth.isAdmin && id.value !== null),
  })
}
