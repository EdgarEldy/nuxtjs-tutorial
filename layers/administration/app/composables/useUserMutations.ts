import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { useAuthStore } from '../../../../app/stores/auth'
import { useUsersService } from '../services/users'
import type { UpdateProfileRequest, UpdateUserRolesRequest } from '../types/users'

/** Variables passed to the administrative user update mutation. */
export interface UserUpdateVariables { id: number; request: UpdateProfileRequest }
/** Variables passed to the role assignment mutation. */
export interface UserRolesVariables { id: number; request: UpdateUserRolesRequest }

/**
 * Updates a user and invalidates private user pages after success.
 * @returns A short-lived administrative update mutation.
 */
export function useUpdateUserMutation() {
  const service = useUsersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: ({ id, request }: UserUpdateVariables) => service.update(id, request),
    onSuccess: () => {
      void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[1] === 'users' && query.queryKey[2] === auth.jti })
    },
    gcTime: 0,
  })
}

/** Deletes a user and invalidates private user list data. */
export function useDeleteUserMutation() {
  const service = useUsersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (id: number) => service.delete(id),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[1] === 'users' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}

/** Locks a user and refreshes session-scoped user pages. */
export function useLockUserMutation() {
  const service = useUsersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (id: number) => service.lock(id),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[1] === 'users' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}

/** Unlocks a user and refreshes session-scoped user pages. */
export function useUnlockUserMutation() {
  const service = useUsersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: (id: number) => service.unlock(id),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[1] === 'users' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}

/** Sends a role assignment diff and invalidates user and role caches. */
export function useUpdateUserRolesMutation() {
  const service = useUsersService()
  const queryClient = useQueryClient()
  const auth = useAuthStore()
  return useMutation({
    mutationFn: ({ id, request }: UserRolesVariables) => service.updateRoles(id, request),
    onSuccess: () => { void queryClient.invalidateQueries({ predicate: query => Array.isArray(query.queryKey) && query.queryKey[0] === 'admin' && query.queryKey[2] === auth.jti }) },
    gcTime: 0,
  })
}
