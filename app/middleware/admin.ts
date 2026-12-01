import { useAuthStore } from '../stores/auth'
import { safeReturnUrl } from '../utils/returnUrl'

/**
 * Requires both a verified browser session and the ADMIN role for administration.
 * @param to - The requested route.
 * @returns A login or forbidden redirect when access is not allowed.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  if (!import.meta.client || !await useNuxtApp().$session.verify()) {
    return navigateTo(`/login?returnUrl=${encodeURIComponent(safeReturnUrl(to.fullPath))}`)
  }
  const auth = useAuthStore()
  if (!auth.hasRole('ADMIN')) return navigateTo('/forbidden')
})
