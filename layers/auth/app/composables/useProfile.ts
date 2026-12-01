import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useAuthStore } from '../../../../app/stores/auth'
import { useAuthService } from '../services/auth'
import type { UpdateProfileRequest } from '../types/auth'

/** Identifies the current account and its permitted editable fields. */
export interface ProfileUpdate {
  id: number
  request: UpdateProfileRequest
}

/**
 * Loads private account data only after session verification.
 * @returns A session-scoped query with retry state.
 */
export function useProfile() {
  const auth = useAuthStore()
  const service = useAuthService()
  // The token identifier isolates cache entries without exposing the token in the key.
  const queryKey = computed(() => ['auth', 'me', auth.jti, auth.sessionRevision])
  return useQuery({
    queryKey,
    queryFn: service.me,
    enabled: computed(() => import.meta.client && auth.isAuthenticated && auth.verified && !!auth.jti),
  })
}

/**
 * Updates the cached profile only if the originating session still owns the response.
 * @returns A mutation for the documented ADMIN-only update endpoint.
 */
export function useUpdateProfileMutation() {
  const auth = useAuthStore()
  const service = useAuthService()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: ProfileUpdate) => service.updateProfile(id, request),
    onMutate: () => ({ jti: auth.jti, revision: auth.sessionRevision }),
    onSuccess: (user, _variables, context) => {
      if (context?.jti && context.jti === auth.jti && context.revision === auth.sessionRevision && auth.verified) {
        queryClient.setQueryData(['auth', 'me', context.jti, context.revision], user)
      }
    },
    gcTime: 0,
  })
}
