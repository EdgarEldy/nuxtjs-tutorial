import axios, { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '../stores/auth'
import { mapApiError } from '../utils/errorMapper'
import { safeReturnUrl } from '../utils/returnUrl'

// Nuxt creates these clients per app/request so server requests cannot share session state.
export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const baseURL = import.meta.server ? config.apiBaseUrl : config.public.apiBaseUrl
  const api = axios.create({ baseURL, allowAbsoluteUrls: false })
  const publicApi = axios.create({ baseURL, allowAbsoluteUrls: false })
  const sessions = new WeakMap<InternalAxiosRequestConfig, { token: string | null; revision: number }>()
  const auth = useAuthStore(nuxtApp.$pinia)

  /**
   * Drops empty scalar filters without losing meaningful zero or false values.
   * @param request - The outgoing Axios request.
   * @returns The request with cleaned plain-object parameters.
   */
  function cleanParams(request: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
    const params: unknown = request.params
    if (params && Object.getPrototypeOf(params) === Object.prototype) {
      request.params = Object.fromEntries(
        Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined),
      )
    }
    return request
  }

  api.interceptors.request.use((request) => {
    cleanParams(request)
    if (import.meta.client) auth.restoreSession()
    // Browser credentials never enter a server-rendered request or payload.
    const token = import.meta.client && auth.isAuthenticated ? auth.token : null
    sessions.set(request, { token, revision: auth.sessionRevision })
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    else request.headers.delete('Authorization')
    return request
  }, undefined, { synchronous: true })

  publicApi.interceptors.request.use((request) => {
    cleanParams(request)
    // The public client must not inherit credentials, even from caller-provided headers.
    request.headers = AxiosHeaders.from(request.headers)
    request.headers.delete('Authorization')
    return request
  }, undefined, { synchronous: true })

  /**
   * Applies consistent errors while preventing late 401 responses from clearing a new session.
   * @param failure - The transport failure received from Axios.
   * @returns A rejected promise containing the normalized application error.
   */
  async function rejectAsAppError(failure: unknown): Promise<never> {
    const error = mapApiError(failure)
    if (import.meta.client && error.kind === 'FORBIDDEN') {
      nuxtApp.runWithContext(() => useSnackbar().show('Access denied', 'error'))
    }
    if (import.meta.client && error.kind === 'UNAUTHENTICATED' && axios.isAxiosError(failure)) {
      const request = failure.config
      const session = request ? sessions.get(request) : undefined
      if (session?.token && session.token === auth.token && session.revision === auth.sessionRevision) {
        auth.clearToken()
        try {
          await nuxtApp.runWithContext(() => {
            if (request?.method?.toLowerCase() === 'get' && request.url?.split('?')[0] === '/auth/me') {
              useSnackbar().show('Session verification failed. Please sign in again.', 'error')
            }
            const route = useRouter().currentRoute.value
            // A failed post-login verification must retain the original destination.
            const destination = route.path === '/login' ? route.query.returnUrl : route.fullPath
            return navigateTo(`/login?returnUrl=${encodeURIComponent(safeReturnUrl(destination, '/categories'))}`)
          })
        } catch {
          // A navigation failure must not replace the transport error.
        }
      }
    }
    throw error
  }

  api.interceptors.response.use(response => response, rejectAsAppError)
  publicApi.interceptors.response.use(response => response, rejectAsAppError)
  return { provide: { api, publicApi } }
})
