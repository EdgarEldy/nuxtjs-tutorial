import { storeToRefs } from 'pinia'
import { useAuthStore } from '../stores/auth'

/**
 * Exposes reactive identity and session actions without duplicating authentication state.
 * @returns Store refs, access checks and browser session actions.
 */
export function useAuth() {
  const auth = useAuthStore()
  const nuxtApp = useNuxtApp()

  /**
   * Revokes the browser session while clearing local state immediately.
   * @returns Whether the backend confirmed revocation.
   */
  async function logout(): Promise<boolean> {
    if (!import.meta.client) return false
    return nuxtApp.$session.logout()
  }

  return {
    ...storeToRefs(auth),
    setToken: auth.setToken,
    clearToken: auth.clearToken,
    restoreSession: auth.restoreSession,
    hasRole: auth.hasRole,
    hasPermission: auth.hasPermission,
    logout,
  }
}
