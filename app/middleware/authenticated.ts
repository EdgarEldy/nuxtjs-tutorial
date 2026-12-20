import { safeReturnUrl } from '../utils/returnUrl'

/**
 * Prevents protected routes from rendering until the browser session is verified.
 * @param to - The route requested by the visitor.
 * @returns A login redirect when no verified session exists.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  // Nuxt middleware can run before mounting, so restoration alone is not sufficient.
  if (import.meta.client && await useNuxtApp().$session.verify()) return
  return navigateTo(`/login?returnUrl=${encodeURIComponent(safeReturnUrl(to.fullPath))}`)
})
