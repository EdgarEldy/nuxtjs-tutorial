import { useAuthStore } from '../stores/auth'

// Client-only plugins are never evaluated while Nuxt renders a public page on the server.
export default defineNuxtPlugin((nuxtApp) => {
  const auth = useAuthStore(nuxtApp.$pinia)
  let checkingToken: string | null = null
  let pending: Promise<boolean> | null = null

  /**
   * Verifies restored credentials before protected data can be displayed.
   * @returns Whether the current session was verified by the API.
   */
  async function verify(): Promise<boolean> {
    auth.restoreSession()
    const token = auth.isAuthenticated ? auth.token : null
    if (!token) return false
    if (auth.verified) return true
    if (pending && checkingToken === token) return pending

    checkingToken = token
    const request = (async () => {
      try {
        await nuxtApp.$api.get('/auth/me', { timeout: 10_000 })
        if (auth.token !== token) return false
        auth.verified = true
        return true
      } catch {
        if (auth.token === token) {
          auth.clearToken()
          nuxtApp.runWithContext(() => useSnackbar().show('Session verification failed. Please sign in again.', 'error'))
        }
        return false
      }
    })()
    pending = request
    try {
      return await request
    } finally {
      if (pending === request) {
        pending = null
        checkingToken = null
      }
    }
  }

  /**
   * Starts bounded server revocation and clears this tab immediately.
   * @returns Whether the API confirmed revocation.
   */
  async function logout(): Promise<boolean> {
    if (!auth.isAuthenticated) {
      auth.clearToken()
      return true
    }
    // Axios captures the session synchronously before local credentials are cleared.
    const request = nuxtApp.$api.post('/auth/logout', undefined, { timeout: 10_000 })
    auth.clearToken()
    try {
      await request
      return true
    } catch {
      return false
    }
  }

  nuxtApp.hook('app:mounted', () => {
    auth.restoreSession()
    if (auth.isAuthenticated) void verify()
  })

  return { provide: { session: { verify, logout } } }
})
