import {
  hydrate,
  VueQueryPlugin,
  type DehydratedState,
} from '@tanstack/vue-query'
import { watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { createQueryClient, dehydratePublic } from '../utils/queryCache'

// Nuxt executes this plugin once per application and once per server request.
export default defineNuxtPlugin((nuxtApp) => {
  const queryClient = createQueryClient()
  nuxtApp.vueApp.use(VueQueryPlugin, { queryClient })

  if (import.meta.client) {
    const auth = useAuthStore(nuxtApp.$pinia)
    // Cancel in-flight private queries before a new session can observe stale data.
    watch(() => auth.token, () => {
      const privateQueries = { predicate: (query: { meta?: Record<string, unknown> }) => query.meta?.public !== true }
      void queryClient.cancelQueries(privateQueries)
      queryClient.removeQueries(privateQueries)
      queryClient.getMutationCache().clear()
    }, { flush: 'sync' })
  }

  if (import.meta.server) {
    // Only explicitly public queries may cross the SSR payload boundary.
    nuxtApp.hooks.hook('app:rendered', () => {
      nuxtApp.payload.vueQueryState = dehydratePublic(queryClient)
    })
  }
  if (import.meta.client) {
    // Hydration reuses the public data rendered by this request without another fetch.
    const state = nuxtApp.payload.vueQueryState as DehydratedState | undefined
    if (state) hydrate(queryClient, state)
  }
  return { provide: { queryClient } }
})
