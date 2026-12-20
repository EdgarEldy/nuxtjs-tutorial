import { useMutation } from '@tanstack/vue-query'
import { useAuthService } from '../services/auth'
import type { ResetPasswordRequest } from '../types/auth'

/** Reset variables separate the query token from the request body. */
export interface ResetPasswordVariables {
  token: string
  request: ResetPasswordRequest
}

/**
 * Keeps login state local to the form, including the 401 error.
 * @returns A mutation whose variables are released promptly.
 */
export function useLoginMutation() {
  const service = useAuthService()
  return useMutation({ mutationFn: service.login, gcTime: 0 })
}

/**
 * Exposes registration state without embedding navigation in the service.
 * @returns A registration mutation.
 */
export function useRegisterMutation() {
  const service = useAuthService()
  return useMutation({ mutationFn: service.register, gcTime: 0 })
}

/**
 * Exposes activation state to the OTP form.
 * @returns An activation mutation.
 */
export function useActivateAccountMutation() {
  const service = useAuthService()
  return useMutation({ mutationFn: service.activateAccount, gcTime: 0 })
}

/**
 * Uses the session coordinator so local state is cleared before revocation completes.
 * @returns A bounded logout mutation.
 */
export function useLogoutMutation() {
  const { $session } = useNuxtApp()
  return useMutation({ mutationFn: () => $session.logout(), gcTime: 0 })
}

/**
 * Exposes recovery request state without disclosing account existence.
 * @returns A recovery mutation.
 */
export function useForgotPasswordMutation() {
  const service = useAuthService()
  return useMutation({ mutationFn: service.forgotPassword, gcTime: 0 })
}

/**
 * Adapts the reset operation to Vue Query's single variables argument.
 * @returns A reset mutation with short-lived sensitive variables.
 */
export function useResetPasswordMutation() {
  const service = useAuthService()
  return useMutation({
    mutationFn: ({ token, request }: ResetPasswordVariables) => service.resetPassword(token, request),
    gcTime: 0,
  })
}
