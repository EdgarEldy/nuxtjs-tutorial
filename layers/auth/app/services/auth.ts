import type { ApiResponse } from '../../../../app/types/api'
import type {
  ActivateAccountRequest, AuthResponse, ForgotPasswordRequest, LoginRequest,
  RegisterRequest, ResetPasswordRequest, UpdateProfileRequest, UserResponse,
} from '../types/auth'

/**
 * Captures this Nuxt application's clients instead of sharing request state between SSR requests.
 * @returns Authentication operations with API envelopes removed.
 */
export function useAuthService() {
  // Nuxt provides clients per application, so a service must not keep them in a singleton.
  const { $api, $publicApi } = useNuxtApp()

  /**
   * Authenticates without attaching an unrelated browser session.
   * @param request - The supplied credentials.
   * @returns The token response.
   */
  async function login(request: LoginRequest): Promise<AuthResponse> {
    const response = await $publicApi.post<ApiResponse<AuthResponse>>('/auth/login', request)
    return response.data.data
  }

  /**
   * Creates a disabled account before the OTP activation step.
   * @param request - The registration fields.
   * @returns The created account.
   */
  async function register(request: RegisterRequest): Promise<UserResponse> {
    const response = await $publicApi.post<ApiResponse<UserResponse>>('/auth/register', request)
    return response.data.data
  }

  /**
   * Activates the account using its emailed code.
   * @param request - The email and activation code.
   * @returns The activated account.
   */
  async function activateAccount(request: ActivateAccountRequest): Promise<UserResponse> {
    const response = await $publicApi.post<ApiResponse<UserResponse>>('/auth/activate-account', request)
    return response.data.data
  }

  /**
   * Requests revocation of the bearer credential.
   * @returns A promise resolved when the API confirms revocation.
   */
  async function logout(): Promise<void> {
    await $api.post('/auth/logout', undefined, { timeout: 10_000 })
  }

  /**
   * Requests a recovery message without identifying registered accounts.
   * @param request - The submitted email.
   * @returns A promise resolved when the request completes.
   */
  async function forgotPassword(request: ForgotPasswordRequest): Promise<void> {
    await $publicApi.post('/auth/forgot-password', request)
  }

  /**
   * Submits only passwords in the body, as the contract puts the token in the query.
   * @param token - The reset link token.
   * @param request - The new password and confirmation.
   * @returns A promise resolved when the reset succeeds.
   */
  async function resetPassword(token: string, request: ResetPasswordRequest): Promise<void> {
    await $publicApi.post('/auth/reset-password', request, { params: { token } })
  }

  /**
   * Obtains account details with a bounded request.
   * @returns The current account, not the authorization claims.
   */
  async function me(): Promise<UserResponse> {
    const response = await $api.get<ApiResponse<UserResponse>>('/auth/me', { timeout: 10_000 })
    return response.data.data
  }

  /**
   * Updates an account through the ADMIN-only endpoint.
   * @param id - The current user's identifier.
   * @param request - The editable fields.
   * @returns The updated account.
   */
  async function updateProfile(id: number, request: UpdateProfileRequest): Promise<UserResponse> {
    const response = await $api.put<ApiResponse<UserResponse>>(`/users/${id}`, request)
    return response.data.data
  }

  return { login, register, activateAccount, logout, forgotPassword, resetPassword, me, updateProfile }
}
